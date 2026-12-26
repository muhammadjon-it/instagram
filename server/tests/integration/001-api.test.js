import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { startStack, makeAccount, makeImage } from "../helpers/env.js";

let s;
let ali;
let vali;
let sami;
let closed;
let image;
before(async () => {
  s = await startStack();
  ali = await makeAccount(s.db, "ali");
  vali = await makeAccount(s.db, "vali");
  sami = await makeAccount(s.db, "sami");
  closed = await makeAccount(s.db, "closed", "PRIVATE");
  image = await makeImage(300, 200);
});
after(() => s?.close());

const publish = async (user, caption = "салом") => {
  const up = await s.put(user, "post-image", "image/jpeg", image);
  assert.equal(up.status, 200);
  const post = await s.call(user, "POST", "/api/posts", {
    caption,
    media: [{ id: up.id }],
  });
  assert.equal(post.status, 201);
  await s.pipeline.idle();
  return { postId: post.body.id, mediaId: up.id };
};

test("[001-AC3] every data route refuses a request without a session", async () => {
  for (const [method, path] of [
    ["GET", `/api/accounts/${ali.id}`],
    ["PATCH", `/api/accounts/${ali.id}/visibility`],
    ["POST", "/api/posts"],
    ["POST", "/api/uploads/init"],
    ["POST", "/api/messages"],
    ["GET", "/api/media/x"],
  ]) {
    const r = await s.call(
      null,
      method,
      path,
      method === "GET" ? undefined : {},
    );
    assert.equal(r.status, 401, `${method} ${path}`);
    assert.equal(r.body.code, "UNAUTHENTICATED");
  }
});

test("[001-AC3] nobody changes another account, and actor ids in the body are ignored", async () => {
  assert.equal(
    (
      await s.call(vali.id, "PATCH", `/api/accounts/${ali.id}/visibility`, {
        visibility: "PRIVATE",
      })
    ).status,
    403,
  );
  assert.equal(
    (await s.call(vali.id, "PATCH", `/api/profiles/${ali.id}`, { bio: "x" }))
      .status,
    403,
  );
  const { postId } = await publish(ali.id);
  await s.call(vali.id, "POST", "/api/likes", { postId, accountId: sami.id });
  assert.deepEqual(
    (await s.db.like.findMany({ where: { postId } })).map((l) => l.accountId),
    [vali.id],
  );
});

test("[001-AC2] account response hides private fields", async () => {
  const other = await s.call(vali.id, "GET", `/api/accounts/${ali.id}`);
  assert.equal(other.status, 200);
  assert.equal(other.body.username, "ali");
  assert.ok(!("email" in other.body) && !("language" in other.body));
  const own = await s.call(ali.id, "GET", `/api/accounts/${ali.id}`);
  assert.equal(own.body.email, "ali@example.test");
  assert.ok(!JSON.stringify([other, own]).includes("HASH-SECRET"));
});

test("[001-AC2] [001-AC3] private post and its file open only for the owner and accepted followers", async () => {
  const { postId, mediaId } = await publish(closed.id, "махфӣ");
  const denied = await s.call(ali.id, "GET", `/api/posts/${postId}`);
  assert.equal(denied.status, 403);
  assert.ok(
    !JSON.stringify(denied.body).includes("махфӣ") &&
      !JSON.stringify(denied.body).includes(mediaId),
  );
  assert.equal(
    (await s.call(ali.id, "GET", `/api/media/${mediaId}`)).status,
    403,
  );
  assert.equal(
    (await s.call(ali.id, "POST", "/api/likes", { postId })).status,
    403,
  );

  assert.equal(
    (
      await s.call(ali.id, "POST", "/api/follows", {
        followingId: closed.id,
        privateTarget: false,
      })
    ).body.status,
    "PENDING",
  );
  assert.equal(
    (await s.call(ali.id, "GET", `/api/posts/${postId}`)).status,
    403,
  );
  assert.equal(
    (
      await s.call(ali.id, "PATCH", "/api/follows/decision", {
        followerId: ali.id,
        accepted: true,
      })
    ).status,
    404,
  );
  assert.equal(
    (
      await s.call(closed.id, "PATCH", "/api/follows/decision", {
        followerId: ali.id,
        accepted: true,
      })
    ).body.status,
    "ACCEPTED",
  );
  assert.equal(
    (await s.call(ali.id, "GET", `/api/posts/${postId}`)).body.caption,
    "махфӣ",
  );
  const file = await fetch(`${s.base}/api/media/${mediaId}`, {
    headers: { "x-test-user": ali.id },
  });
  assert.equal(file.status, 200);
  assert.match(file.headers.get("cache-control"), /private, no-store/);
  assert.ok((await file.arrayBuffer()).byteLength > 0);
});

test("[001-AC1] [001-AC2] owner updates the profile and others do not see the language", async () => {
  const own = await s.call(ali.id, "PATCH", `/api/profiles/${ali.id}`, {
    bio: "салом",
    language: "ru",
  });
  assert.deepEqual([own.body.bio, own.body.language], ["салом", "ru"]);
  const other = await s.call(vali.id, "GET", `/api/profiles/${ali.id}`);
  assert.deepEqual(
    [other.body.bio, "language" in other.body],
    ["салом", false],
  );
  assert.equal(
    (
      await s.call(ali.id, "PATCH", `/api/profiles/${ali.id}`, {
        language: "de",
      })
    ).status,
    400,
  );
});

test("[001-AC8] a rejected follow request can be sent again", async () => {
  await s.call(sami.id, "POST", "/api/follows", { followingId: closed.id });
  assert.equal(
    (
      await s.call(closed.id, "PATCH", "/api/follows/decision", {
        followerId: sami.id,
        accepted: false,
      })
    ).body.status,
    null,
  );
  assert.equal(
    (await s.call(sami.id, "POST", "/api/follows", { followingId: closed.id }))
      .body.status,
    "PENDING",
  );
});

test("[001-AC3] a stranger cannot read a conversation or send to it", async () => {
  const c = await s.services.conversations.open(ali.id, vali.id);
  await s.call(ali.id, "POST", "/api/messages", {
    conversationId: c.id,
    clientMessageId: "x1",
    body: "пинҳон",
  });
  const read = await s.call(sami.id, "GET", `/api/conversations/${c.id}`);
  assert.equal(read.status, 403);
  assert.ok(!JSON.stringify(read.body).includes("пинҳон"));
  assert.equal(
    (
      await s.call(sami.id, "POST", "/api/messages", {
        conversationId: c.id,
        clientMessageId: "x2",
        body: "x",
      })
    ).status,
    403,
  );
  assert.equal(
    (await s.call(vali.id, "GET", `/api/conversations/${c.id}`)).body
      .messages[0].body,
    "пинҳон",
  );
});

test("[001-AC7] concurrent requests with one key run once and answer the same", async () => {
  const { id: mediaId } = await s.put(
    ali.id,
    "post-image",
    "image/jpeg",
    image,
  );
  const send = () =>
    s.call(
      ali.id,
      "POST",
      "/api/posts",
      { caption: "як бор", media: [{ id: mediaId }] },
      { "idempotency-key": "post-1" },
    );
  const all = await Promise.all(Array.from({ length: 8 }, send));
  assert.deepEqual([...new Set(all.map((r) => r.status))], [201]);
  assert.equal(new Set(all.map((r) => r.body.id)).size, 1);
  assert.equal(await s.db.post.count({ where: { caption: "як бор" } }), 1);
  const reused = await s.call(
    ali.id,
    "POST",
    "/api/posts",
    { caption: "дигар", media: [{ id: mediaId }] },
    { "idempotency-key": "post-1" },
  );
  assert.equal(reused.status, 422);
  assert.equal(
    (
      await s.call(
        vali.id,
        "POST",
        "/api/follows",
        { followingId: ali.id },
        { "idempotency-key": "post-1" },
      )
    ).status,
    200,
    "калид ба ҳисоб вобаста аст",
  );
});

test("[001-AC7] a failed request is not remembered under its key", async () => {
  const headers = { "idempotency-key": "retry-1" };
  const body = { postId: "missing" };
  assert.equal(
    (await s.call(ali.id, "POST", "/api/likes", body, headers)).status,
    403,
  );
  assert.equal(
    await s.db.idempotencyRecord.count({ where: { key: "retry-1" } }),
    0,
  );
});

test("[001-AC7] concurrent likes, follows and messages without a key create one row", async () => {
  const { postId } = await publish(ali.id);
  const c = await s.services.conversations.open(sami.id, vali.id);
  const eight = (fn) => Promise.all(Array.from({ length: 8 }, fn));
  const answers = [
    ...(await eight(() => s.call(sami.id, "POST", "/api/likes", { postId }))),
    ...(await eight(() =>
      s.call(sami.id, "POST", "/api/follows", { followingId: ali.id }),
    )),
    ...(await eight(() =>
      s.call(sami.id, "POST", "/api/messages", {
        conversationId: c.id,
        clientMessageId: "same",
        body: "салом",
      }),
    )),
  ];
  assert.ok(
    answers.every((r) => r.status < 300),
    JSON.stringify(answers.find((r) => r.status >= 300)),
  );
  assert.equal(await s.db.like.count({ where: { postId } }), 1);
  assert.equal(
    await s.db.follow.count({
      where: { followerId: sami.id, followingId: ali.id },
    }),
    1,
  );
  assert.equal(
    await s.db.message.count({ where: { conversationId: c.id } }),
    1,
  );
  assert.equal(
    (await s.call(sami.id, "DELETE", "/api/likes", { postId })).status,
    200,
  );
  assert.equal(
    (await s.call(sami.id, "DELETE", "/api/likes", { postId })).status,
    200,
  );
});

test("[001-AC10] database failure gives a general retry answer without details", async () => {
  const broken = new Proxy(
    {},
    {
      get: () =>
        new Proxy(
          {},
          {
            get: () => async () => {
              throw Object.assign(
                new Error(
                  "Can't reach database server at `localhost:5432` password=abc",
                ),
                { name: "PrismaClientInitializationError" },
              );
            },
          },
        ),
    },
  );
  const b = await startStack({ db: broken, root: s.root });
  const r = await b.call(ali.id, "GET", `/api/accounts/${ali.id}`);
  assert.equal(r.status, 503);
  assert.equal(r.body.code, "DB_UNAVAILABLE");
  assert.ok(!/localhost|abc/.test(JSON.stringify(r.body) + b.logs.join("")));
  assert.ok(b.logs.some((l) => l.includes(r.body.requestId)));
  await b.close({ keep: true });
});

test("[001-AC11] validation errors carry code, message key and field errors", async () => {
  const r = await s.call(ali.id, "POST", "/api/uploads/init", {
    kind: "post-image",
    mimeType: "image/jpeg",
    byteSize: 20_000_001,
  });
  assert.equal(r.status, 400);
  assert.deepEqual(
    { ...r.body, requestId: "x" },
    {
      code: "MEDIA_SIZE_LIMIT",
      messageKey: "errors.mediaSizeLimit",
      fieldErrors: { byteSize: { code: "MAX", limit: 20_000_000 } },
      requestId: "x",
    },
  );
  const bad = await fetch(`${s.base}/api/likes`, {
    method: "POST",
    headers: { "x-test-user": ali.id, "content-type": "application/json" },
    body: "{oops",
  });
  assert.equal(bad.status, 400);
  assert.equal((await bad.json()).code, "INVALID_JSON");
  assert.equal(
    (await s.call(ali.id, "POST", "/api/posts", { media: "x" })).status,
    400,
  );
  assert.equal(
    (await s.call(ali.id, "PATCH", `/api/profiles/${ali.id}`, { bio: 5 }))
      .status,
    400,
  );
});

test("[001-AC3] [001-AC11] a follow decision without a proper followerId changes nothing", async () => {
  const owner = await makeAccount(s.db, "decider", "PRIVATE");
  for (const who of [ali, vali])
    await s.call(who.id, "POST", "/api/follows", { followingId: owner.id });
  for (const body of [
    { accepted: true },
    {},
    { followerId: { not: "x" }, accepted: true },
    { followerId: "", accepted: true },
    { followerId: ali.id },
    { followerId: ali.id, accepted: "true" },
  ]) {
    const r = await s.call(owner.id, "PATCH", "/api/follows/decision", body);
    assert.deepEqual(
      [r.status, r.body.code],
      [400, "VALIDATION_FAILED"],
      JSON.stringify(body),
    );
    assert.ok(r.body.fieldErrors);
  }
  assert.equal(
    await s.db.follow.count({
      where: { followingId: owner.id, status: "PENDING" },
    }),
    2,
  );
});

test("[001-AC7] creating without a key is refused, and a double click creates one publication", async () => {
  const { mediaId } = await publish(ali.id);
  for (const [url, body] of [
    ["/api/posts", { media: [{ id: mediaId }] }],
    ["/api/stories", { mediaId }],
    ["/api/reels", { mediaId }],
    [
      "/api/uploads/init",
      { kind: "avatar", mimeType: "image/png", byteSize: 5 },
    ],
  ]) {
    const res = await fetch(s.base + url, {
      method: "POST",
      headers: { "x-test-user": ali.id, "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    assert.deepEqual(
      [res.status, (await res.json()).code],
      [400, "IDEMPOTENCY_KEY_REQUIRED"],
      url,
    );
  }
  for (const [model, url, data, where] of [
    [
      "story",
      "/api/stories",
      { state: "PUBLISHED", queuedAt: new Date() },
      (mediaId) => ({ mediaId }),
    ],
    [
      "reel",
      "/api/reels",
      { durationMs: 2000 },
      (id) => ({ media: { some: { id } } }),
    ],
  ]) {
    const kind = await s.db.media.create({
      data: {
        ownerId: ali.id,
        kind: model,
        mimeType: "video/mp4",
        byteSize: 1,
        objectKey: `k-${model}`,
        ...data,
      },
    });
    const twice = () =>
      s.call(
        ali.id,
        "POST",
        url,
        { mediaId: kind.id },
        { "idempotency-key": `twice-${model}` },
      );
    assert.deepEqual(
      (await Promise.all([twice(), twice()])).map((r) => r.status),
      [201, 201],
    );
    const table = model === "reel" ? s.db.post : s.db.story;
    assert.equal(await table.count({ where: where(kind.id) }), 1);
  }
  const init = () =>
    s.call(
      ali.id,
      "POST",
      "/api/uploads/init",
      { kind: "avatar", mimeType: "image/png", byteSize: 5 },
      { "idempotency-key": "init-1" },
    );
  assert.equal(
    new Set((await Promise.all([init(), init()])).map((r) => r.body.id)).size,
    1,
  );
});

test("[001-AC3] a private object and a missing object give the same answer", async () => {
  const { postId, mediaId } = await publish(closed.id);
  const c = await s.services.conversations.open(ali.id, sami.id);
  const same = (r) => [
    r.status,
    r.body.code,
    r.body.messageKey,
    Object.keys(r.body).length,
  ];
  for (const [kind, id] of [
    ["posts", postId],
    ["media", mediaId],
    ["conversations", c.id],
    ["uploads", mediaId],
  ]) {
    const hidden = await s.call(vali.id, "GET", `/api/${kind}/${id}`);
    assert.equal(hidden.status, 403, kind);
    assert.deepEqual(
      same(hidden),
      same(await s.call(vali.id, "GET", `/api/${kind}/missing`)),
      kind,
    );
  }
});

test("[001-AC1] [001-AC3] a file sent in Direct opens for participants only", async () => {
  const c = await s.services.conversations.open(ali.id, vali.id);
  const up = await s.upload(ali.id, "message-image", "image/jpeg", image);
  await s.pipeline.idle();
  const other = await s.call(vali.id, "POST", "/api/messages", {
    conversationId: c.id,
    clientMessageId: "steal",
    mediaId: up.id,
  });
  assert.equal(other.status, 403);
  const sent = await s.call(ali.id, "POST", "/api/messages", {
    conversationId: c.id,
    clientMessageId: "pic",
    mediaId: up.id,
  });
  assert.deepEqual([sent.status, sent.body.media.id], [201, up.id]);
  assert.equal(
    (
      await s.call(vali.id, "GET", `/api/conversations/${c.id}`)
    ).body.messages.at(-1).media.id,
    up.id,
  );
  assert.equal(
    (
      await fetch(`${s.base}/api/media/${up.id}`, {
        headers: { "x-test-user": vali.id },
      })
    ).status,
    200,
  );
  assert.equal(
    (await s.call(sami.id, "GET", `/api/media/${up.id}`)).status,
    403,
  );
  assert.equal(
    (
      await s.call(ali.id, "POST", "/api/messages", {
        conversationId: c.id,
        clientMessageId: "none",
      })
    ).status,
    400,
  );
  assert.ok(
    (
      await s.call(ali.id, "POST", "/api/messages", {
        conversationId: c.id,
        clientMessageId: "empty",
        body: "x",
        mediaId: "",
      })
    ).body.fieldErrors.mediaId,
  );
});

test("[001-AC9] resending a message after a lost answer keeps one message", async () => {
  const c = await s.services.conversations.open(ali.id, vali.id);
  const send = () =>
    s.call(ali.id, "POST", "/api/messages", {
      conversationId: c.id,
      clientMessageId: "again",
      body: "салом",
    });
  const [first, second] = [await send(), await send()];
  assert.deepEqual([first.status, second.status], [201, 200]);
  assert.equal(first.body.id, second.body.id);
  assert.equal(
    await s.db.message.count({
      where: { conversationId: c.id, clientMessageId: "again" },
    }),
    1,
  );
});
