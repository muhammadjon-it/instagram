import test, { after, before, beforeEach } from "node:test";
import { pairKey } from "../../src/services/pairKey.js";
import assert from "node:assert/strict";
import {
  enableTotp,
  PASSWORD,
  phoneCode,
  startSite,
} from "../helpers/browser.js";

const DAY = 86_400;
let s;
let ali;
let vali;
let sami;
let me;
let viewer;
before(async () => {
  s = await startSite();
});
after(() => s?.close());
beforeEach(async () => {
  await s.reset();
  ali = await s.account("ali");
  vali = await s.account("vali");
  sami = await s.account("sami");
  me = s.browser();
  viewer = s.browser();
  await me.login("ali");
  await viewer.login("vali");
});
const media = async (owner, kind, extra = {}) =>
  s.db.media.create({
    data: {
      ownerId: owner.id,
      kind,
      mimeType: "image/jpeg",
      byteSize: 4,
      state: "PUBLISHED",
      objectKey: (await s.storage.put({ bytes: Buffer.from("test") }))
        .objectKey,
      queuedAt: new Date(),
      ...extra,
    },
  });
const follow = (from, to, status = "ACCEPTED") =>
  s.db.follow.create({
    data: { followerId: from.id, followingId: to.id, status },
  });
async function world() {
  await follow(ali, vali);
  await follow(vali, ali);
  await follow(sami, vali);
  await follow(vali, sami);
  const avatar = await media(ali, "avatar");
  await s.db.profile.update({
    where: { accountId: ali.id },
    data: { avatarMediaId: avatar.id },
  });
  const image = await media(ali, "post-image");
  const post = await s.db.post.create({
    data: {
      authorId: ali.id,
      state: "PUBLISHED",
      publishedAt: new Date(),
      media: { connect: { id: image.id } },
    },
  });
  const own = await s.db.post.create({
    data: { authorId: vali.id, state: "PUBLISHED", publishedAt: new Date() },
  });
  await s.db.like.create({ data: { postId: own.id, accountId: ali.id } });
  const reel = await s.db.post.create({
    data: {
      authorId: ali.id,
      kind: "REEL",
      inFeed: false,
      state: "PUBLISHED",
      publishedAt: new Date(),
      media: { connect: { id: (await media(ali, "reel")).id } },
    },
  });
  const story = await s.db.story.create({
    data: {
      authorId: ali.id,
      state: "PUBLISHED",
      expiresAt: new Date(Date.now() + 9e7),
      mediaId: (await media(ali, "story")).id,
    },
  });
  const chat = await s.db.conversation.create({
    data: {
      pairKey: pairKey(ali.id, vali.id),
      participants: { create: [{ accountId: ali.id }, { accountId: vali.id }] },
    },
  });
  const photo = await media(ali, "message-image");
  await s.db.message.create({
    data: {
      conversationId: chat.id,
      senderId: ali.id,
      clientMessageId: "1",
      body: "салом",
      mediaId: photo.id,
    },
  });
  return { avatar, image, post, own, reel, story, chat, photo };
}
const deactivate = () =>
  me.post("/security/deactivate", { password: PASSWORD });
const askDelete = () => me.post("/security/delete", { password: PASSWORD });
const confirmDelete = () => me.post("/security/delete/confirm");
const names = (answer) => answer.body.items.map((item) => item.username);
const stateOf = async () => s.db.account.findUnique({ where: { id: ali.id } });

test("[005-AC41] deactivation closes every session, full login brings everything back", async () => {
  await world();
  const phone = s.browser();
  await phone.login("ali");
  assert.equal(
    (await me.post("/security/deactivate", { password: "wrong-one" })).status,
    403,
  );
  assert.equal((await deactivate()).status, 200);
  assert.ok(!me.jar.has("ig_session"));
  assert.equal((await phone.get("/auth/me")).status, 401);
  assert.equal((await viewer.get("/profiles/by-username/ali")).status, 404);
  assert.equal((await me.login("ali")).status, 200);
  const profile = (await viewer.get("/profiles/by-username/ali")).body;
  assert.deepEqual(profile.counts, { posts: 2, followers: 1, following: 1 });
});

test("[005-AC41] with 2FA the account wakes up only after the second step", async () => {
  const { codes } = await enableTotp(s, me);
  await deactivate();
  await me.login("ali");
  assert.equal((await stateOf()).state, "DEACTIVATED");
  await me.post("/auth/two-factor", { backupCode: codes[0] });
  assert.equal((await stateOf()).state, "ACTIVE");
});

for (const [name, hide] of [
  ["deactivated", deactivate],
  ["waiting for deletion", async () => (await askDelete(), confirmDelete())],
])
  test(`[005-AC42] ${name} account is hidden in every address like an unknown one`, async () => {
    const w = await world();
    await follow(ali, sami, "PENDING");
    const samiBrowser = s.browser();
    await samiBrowser.login("sami");
    const paths = [
      `/profiles/${ali.id}`,
      "/profiles/by-username/ali",
      `/accounts/${ali.id}`,
      `/profiles/${ali.id}/followers`,
      `/profiles/${ali.id}/following`,
      `/profiles/${ali.id}/content/posts`,
      `/posts/${w.post.id}`,
      `/reels/${w.reel.id}`,
      `/stories/${w.story.id}`,
    ];
    const files = [w.avatar.id, w.image.id].map(
      (id) => `${s.base}/api/media/${id}`,
    );
    const read = (url) =>
      fetch(url, {
        headers: { cookie: `ig_session=${viewer.jar.get("ig_session")}` },
      });
    for (const path of paths)
      assert.equal((await viewer.get(path)).status, 200, path);
    for (const url of files) assert.equal((await read(url)).status, 200);
    assert.equal((await viewer.get("/feed")).body.posts.length, 1);
    assert.equal((await viewer.get(`/posts/${w.own.id}`)).body.likeCount, 1);

    assert.ok((await hide()).status < 300);

    const strip = ({ status, body: { requestId, ...body } }) => ({
      status,
      body,
      id: undefined,
    });
    for (const path of paths) {
      const unknown = path
        .replace(ali.id, "unknown")
        .replace("ali", "unknown")
        .replace(w.post.id, "unknown")
        .replace(w.reel.id, "unknown")
        .replace(w.story.id, "unknown");
      assert.deepEqual(
        strip(await viewer.get(path)),
        strip(await viewer.get(unknown)),
        path,
      );
    }
    for (const url of files) assert.equal((await read(url)).status, 403);
    assert.equal((await viewer.get("/feed")).body.posts.length, 0);
    assert.equal((await viewer.get("/feed/new")).body.hasNew, false);
    assert.equal((await viewer.get(`/posts/${w.own.id}`)).body.likeCount, 0);
    assert.equal(
      (await viewer.get(`/profiles/${vali.id}/content/posts`)).body.items[0]
        .likeCount,
      0,
    );
    // Рӯйхат ва шумораи ҳисоби дигар.
    assert.deepEqual(
      names(await viewer.get(`/profiles/${vali.id}/followers`)),
      ["sami"],
    );
    assert.deepEqual(
      names(await viewer.get(`/profiles/${vali.id}/following`)),
      ["sami"],
    );
    const { counts } = (await viewer.get(`/profiles/${vali.id}`)).body;
    assert.deepEqual([counts.followers, counts.following], [1, 1]);
    assert.deepEqual(names(await samiBrowser.get("/follows/requests")), []);
    assert.equal(
      (await samiBrowser.get(`/profiles/${sami.id}`)).body.requestCount,
      0,
    );
    const decide = await samiBrowser.patch("/follows/decision", {
      followerId: ali.id,
      accepted: true,
    });
    assert.equal(decide.status, 404);
    // Амалҳо бо он имкон надоранд.
    assert.equal(
      (await samiBrowser.post("/follows", { followingId: ali.id })).status,
      404,
    );
    assert.equal(
      (await viewer.post("/likes", { postId: w.post.id })).status,
      403,
    );
    assert.equal(
      (await viewer.patch(`/profiles/${ali.id}/restriction`, { blocked: true }))
        .status,
      404,
    );
    const text = await viewer.post("/messages", {
      conversationId: w.chat.id,
      clientMessageId: "2",
      body: "ҳа",
    });
    assert.equal(text.status, 403);
    // Чати пешина мемонад, бе ном.
    const { messages } = (await viewer.get(`/conversations/${w.chat.id}`)).body;
    assert.deepEqual(
      [messages[0].body, messages[0].sender],
      ["салом", { id: ali.id, deleted: true }],
    );
  });

test("[005-AC43] nothing changes before the second confirmation; the date is 30 days ahead", async () => {
  const phone = s.browser();
  await phone.login("ali");
  assert.equal((await confirmDelete()).status, 401);
  const asked = await askDelete();
  assert.deepEqual(
    [asked.status, asked.body.deleteAt],
    [202, "2027-01-23T12:00:00.000Z"],
  );
  assert.equal((await stateOf()).state, "ACTIVE");
  assert.equal((await phone.get("/auth/me")).status, 200);
  s.wait(601);
  assert.equal((await confirmDelete()).status, 401, "confirmation expires");
  assert.equal((await stateOf()).state, "ACTIVE");
  await askDelete();
  const done = await confirmDelete();
  assert.equal(done.status, 200);
  const row = await stateOf();
  assert.equal(row.state, "DELETING");
  assert.equal(row.deleteAt.toISOString(), done.body.deleteAt);
  assert.equal((await phone.get("/auth/me")).status, 401);
  assert.equal((await me.get("/auth/me")).status, 401);
});

test("[005-AC44] login before the date shows it, and only a clear yes restores the account", async () => {
  const { secret } = await enableTotp(s, me);
  await askDelete();
  await confirmDelete();
  s.wait(29 * DAY);
  assert.equal((await me.login("ali")).body.next, "TWO_FACTOR");
  const step = await me.post("/auth/two-factor", {
    code: phoneCode(secret, s.now()),
  });
  assert.deepEqual(
    [step.status, step.body],
    [202, { next: "RESTORE", deleteAt: "2027-01-23T12:00:00.000Z" }],
  );
  assert.equal((await me.get("/auth/me")).status, 401);
  assert.equal(
    (await stateOf()).state,
    "DELETING",
    "going back keeps the deletion",
  );
  const back = await me.post("/auth/restore");
  assert.deepEqual([back.status, back.body.account.username], [200, "ali"]);
  const row = await stateOf();
  assert.deepEqual([row.state, row.deleteAt], ["ACTIVE", null]);
  assert.equal((await me.get("/auth/me")).status, 200);
  assert.equal((await me.post("/auth/restore")).status, 401);
});

test("[005-AC44] after the date login, restore and recovery are over even before the sweep", async () => {
  await askDelete();
  await confirmDelete();
  s.wait(30 * DAY - 60);
  assert.equal((await me.login("ali")).body.next, "RESTORE");
  s.wait(61);
  assert.equal((await me.post("/auth/restore")).status, 401);
  assert.equal((await me.login("ali")).status, 401);
  s.mails.length = 0;
  assert.equal((await me.post("/auth/recovery", { login: "ali" })).status, 202);
  assert.equal(s.mails.length, 0);
});

test("[005-AC45] final deletion removes the rows and files and frees the name and email", async () => {
  const w = await world();
  await enableTotp(s, me);
  await me.post("/settings/problems", { text: "x" });
  await askDelete();
  await confirmDelete();
  s.wait(30 * DAY - 1);
  await s.removal.sweep();
  assert.equal((await stateOf()).username, "ali", "day 29");
  assert.equal(await s.storage.size(w.image.objectKey), 4);
  // Сервер дар рӯзи сиюм хомӯш буд ва баъд ба кор даромад.
  s.wait(3 * DAY);
  await s.removal.sweep();
  const row = await stateOf();
  assert.equal(row.state, "DELETED");
  assert.ok(!JSON.stringify(row).includes("ali@example"));
  assert.equal(row.passwordHash, "");
  const byAccount = { where: { accountId: ali.id } };
  for (const model of [
    "profile",
    "like",
    "session",
    "twoFactor",
    "backupCode",
    "authTicket",
    "problemReport",
    "idempotencyRecord",
  ])
    assert.equal(await s.db[model].count(byAccount), 0, model);
  for (const model of ["post", "story"])
    assert.equal(
      await s.db[model].count({ where: { authorId: ali.id } }),
      0,
      model,
    );
  assert.equal(
    await s.db.follow.count({
      where: { OR: [{ followerId: ali.id }, { followingId: ali.id }] },
    }),
    0,
  );
  for (const file of [w.image, w.avatar])
    await assert.rejects(s.storage.size(file.objectKey), { code: "ENOENT" });
  assert.equal((await me.login("ali")).status, 401);
  assert.equal((await viewer.get("/profiles/by-username/ali")).status, 404);
  assert.equal((await viewer.get(`/profiles/${ali.id}`)).status, 404);
  assert.equal(
    (await viewer.get(`/posts/${w.own.id}`)).status,
    200,
    "others keep their posts",
  );
  const again = await s.account("ali");
  assert.notEqual(again.id, ali.id);
  await s.removal.sweep();
  assert.equal(await s.db.account.count(), 4);
});

test("[005-AC46] messages and their files stay, the name does not", async () => {
  const w = await world();
  await askDelete();
  await confirmDelete();
  s.wait(31 * DAY);
  await s.removal.sweep();
  const { messages } = (await viewer.get(`/conversations/${w.chat.id}`)).body;
  assert.equal(messages.length, 1);
  assert.deepEqual(
    [messages[0].body, messages[0].sender],
    ["салом", { id: ali.id, deleted: true }],
  );
  assert.ok(
    !JSON.stringify(messages).includes("ali@") &&
      !JSON.stringify(messages).includes('"ali"'),
  );
  const file = await fetch(`${s.base}${messages[0].media.url}`, {
    headers: { cookie: `ig_session=${viewer.jar.get("ig_session")}` },
  });
  assert.deepEqual([file.status, await file.text()], [200, "test"]);
});

test("[005-AC45] an account restored in time is not touched by the sweep", async () => {
  await world();
  await askDelete();
  await confirmDelete();
  s.wait(29 * DAY);
  await me.login("ali");
  await me.post("/auth/restore");
  s.wait(5 * DAY);
  await s.removal.sweep();
  assert.equal((await stateOf()).state, "ACTIVE");
  assert.equal(await s.db.post.count({ where: { authorId: ali.id } }), 2);
});
