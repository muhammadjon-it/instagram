import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { startReels } from "../helpers/reels.js";
import { publishDue } from "../../src/services/publishPlan.js";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
let w;
let number = 0;
before(async () => {
  w = await startReels();
});
after(() => w?.close());

// Ҳисобҳои нав барои ҳар санҷиш.
const people = (...names) =>
  Promise.all(names.map((name) => w.person(`${name}${(number += 1)}`)));
const patch = (who, id, body) => w.api(who, "PATCH", `/posts/${id}`, body);
const read = (who, id) => w.api(who, "GET", `/posts/${id}`);
const grid = async (who, owner) =>
  (await w.api(who, "GET", `/profiles/${owner.id}/content/posts`)).items;
const kinds = async (who) =>
  (await w.api(who, "GET", "/notifications")).notifications.map(
    (row) => row.kind,
  );
const at = (ms) => new Date(Date.now() + ms).toISOString();
const makePost = async (who, body = {}, status = 201) => {
  const id = await w.put(who, "post-image", "image/png", await w.image("red"));
  const post = await w.api(
    who,
    "POST",
    "/posts",
    { media: [{ id }], ...body },
    status,
  );
  await w.s.pipeline.idle();
  return post;
};

test("[018-AC1] [018-AC2] [018-AC3] an invited co-author accepts, one post is in both profiles, and may leave", async () => {
  const [ali, vali, other] = await people("ali", "vali", "other");
  const { id } = await w.post(ali);
  await patch(ali, id, { collaborators: [vali.id] });
  assert.deepEqual(await grid(other, vali), []);
  assert.deepEqual((await read(other, id)).collaborators, []);
  assert.equal((await read(vali, id)).collaborators[0].status, "PENDING");
  assert.ok((await kinds(vali)).includes("COLLAB_INVITE"));
  await w.api(vali, "PUT", `/posts/${id}/collaboration`);
  for (const owner of [ali, vali])
    assert.deepEqual(
      (await grid(other, owner)).map((item) => item.id),
      [id],
    );
  assert.ok((await kinds(ali)).includes("COLLAB_ACCEPTED"));
  assert.equal(
    await w.status(vali, "PATCH", `/posts/${id}`, { caption: "x" }),
    403,
  );
  assert.equal(await w.status(vali, "DELETE", `/posts/${id}`), 403);
  await w.api(vali, "DELETE", `/posts/${id}/collaboration`);
  assert.deepEqual(await grid(other, vali), []);
  assert.equal((await grid(other, ali)).length, 1);
});

test("[018-AC1] up to 5 co-authors, never the author, a stranger to a private account or a blocked one", async () => {
  const [ali, ...many] = await people("ali", "a", "b", "c", "d", "e", "f");
  const { id } = await w.post(ali);
  const send = (ids) =>
    w.code(ali, "PATCH", `/posts/${id}`, { collaborators: ids });
  assert.equal((await send(many.map((one) => one.id)))[0], 400);
  assert.equal((await send([ali.id]))[0], 400);
  await w.api(ali, "PATCH", `/profiles/${many[0].id}/restriction`, {
    blocked: true,
  });
  assert.deepEqual(await send([many[0].id]), [409, "COLLAB_UNAVAILABLE"]);
  const secret = await w.person(`secret${(number += 1)}`, "PRIVATE");
  const hidden = await w.post(secret);
  assert.deepEqual(
    await w.code(secret, "PATCH", `/posts/${hidden.id}`, {
      collaborators: [many[1].id],
    }),
    [409, "COLLAB_UNAVAILABLE"],
  );
});

test("[018-AC4] the author's visibility decides who sees the shared post, and Block removes the co-author", async () => {
  const ali = await w.person(`priv${(number += 1)}`, "PRIVATE");
  const [vali, other] = await people("vali", "other");
  await w.follow(vali, ali);
  const { id } = await w.post(ali);
  await patch(ali, id, { collaborators: [vali.id] });
  await w.api(vali, "PUT", `/posts/${id}/collaboration`);
  assert.deepEqual(await grid(other, vali), []);
  assert.equal((await grid(vali, vali)).length, 1);
  await w.api(ali, "PATCH", `/profiles/${vali.id}/restriction`, {
    blocked: true,
  });
  assert.equal(await w.db.postCollaborator.count({ where: { postId: id } }), 0);
});

test("[018-AC5] [018-AC6] [018-AC7] a scheduled post is only for its author and is published exactly once", async () => {
  const [ali, vali] = await people("ali", "vali");
  const { id } = await makePost(ali, { publishAt: at(HOUR) });
  assert.equal((await read(ali, id)).state, "SCHEDULED");
  assert.equal(await w.status(vali, "GET", `/posts/${id}`), 403);
  assert.deepEqual(await grid(ali, ali), []);
  const plan = await w.api(ali, "GET", "/posts/scheduled");
  assert.deepEqual(
    plan.posts.map((post) => post.id),
    [id],
  );
  await patch(ali, id, { caption: "нав", publishAt: at(2 * HOUR) });
  await publishDue(w.db, new Date(Date.now() + HOUR));
  assert.equal((await read(ali, id)).state, "SCHEDULED");
  // Ду сервер ё бозоғозӣ: ду кори ҳамзамон.
  const late = new Date(Date.now() + 3 * HOUR);
  await Promise.all([publishDue(w.db, late), publishDue(w.db, late)]);
  const post = await read(vali, id);
  assert.deepEqual([post.state, post.caption], ["PUBLISHED", "нав"]);
  const { publishedAt } = post;
  await publishDue(w.db, late);
  assert.equal((await read(vali, id)).publishedAt, publishedAt);
});

test("[018-AC5] [018-AC6] [018-AC8] time limits, 25 a day, publish now and cancel", async () => {
  const [ali] = await people("ali");
  const media = [
    { id: await w.put(ali, "post-image", "image/png", await w.image("blue")) },
  ];
  for (const publishAt of [at(-HOUR), at(31 * DAY), "2026-13-01", 5])
    assert.equal(
      (await w.code(ali, "POST", "/posts", { media, publishAt }))[0],
      400,
    );
  const day = new Date(Date.now() + 3 * DAY);
  day.setUTCHours(12, 0, 0, 0);
  await w.db.post.createMany({
    data: Array.from({ length: 25 }, () => ({
      authorId: ali.id,
      state: "SCHEDULED",
      publishAt: day,
    })),
  });
  assert.deepEqual(
    await w.code(ali, "POST", "/posts", {
      media,
      publishAt: day.toISOString(),
    }),
    [409, "SCHEDULE_LIMIT"],
  );
  const one = await makePost(ali, { publishAt: at(HOUR) });
  assert.equal(
    (await w.api(ali, "POST", `/posts/${one.id}/publish`)).state,
    "PUBLISHED",
  );
  const two = await makePost(ali, { publishAt: at(HOUR) });
  await w.api(ali, "DELETE", `/posts/${two.id}`);
  await publishDue(w.db, new Date(Date.now() + 2 * HOUR));
  assert.equal(await w.status(ali, "GET", `/posts/${two.id}`), 403);
});

test("[018-AC9] [018-AC10] [018-AC11] alt text and the AI label are set, changed and removed after publishing", async () => {
  const [ali, vali] = await people("ali", "vali");
  const id = await w.put(ali, "post-image", "image/png", await w.image("red"));
  const made = await w.api(
    ali,
    "POST",
    "/posts",
    { media: [{ id, alt: "Кӯҳ" }], aiLabel: true },
    201,
  );
  await w.s.pipeline.idle();
  let post = await read(vali, made.id);
  assert.deepEqual([post.media[0].alt, post.aiLabel], ["Кӯҳ", true]);
  await patch(ali, made.id, { alts: { [id]: "Дарё" }, aiLabel: false });
  post = await read(vali, made.id);
  assert.deepEqual([post.media[0].alt, post.aiLabel], ["Дарё", false]);
  assert.equal(
    await w.status(ali, "PATCH", `/posts/${made.id}`, {
      alts: { [id]: "я".repeat(201) },
    }),
    400,
  );
  const foreign = await w.post(vali);
  assert.equal(
    await w.status(ali, "PATCH", `/posts/${made.id}`, {
      alts: { [foreign.media[0].id]: "x" },
    }),
    400,
  );
});

test("[018-AC13] [018-AC14] the audio of a published Reel is replaced, muted and restored; likes stay", async () => {
  const [ali, vali] = await people("ali", "vali");
  const reel = await w.publish(ali, await w.clip(["red", "blue"], { hz: 440 }));
  await w.api(vali, "POST", "/likes", { postId: reel.id });
  const song = await w.addAudio(ali, await w.tone(880, 3));
  const before = await w.db.media.findFirst({ where: { postId: reel.id } });
  const queued = await patch(ali, reel.id, { audio: { id: song.id } });
  assert.equal(queued.audioChange, "PENDING");
  assert.equal(queued.state, "PUBLISHED");
  await w.s.pipeline.idle();
  let now = await w.api(ali, "GET", `/reels/${reel.id}`);
  const after = await w.db.media.findFirst({ where: { postId: reel.id } });
  assert.equal(now.reel.audio.id, song.id);
  assert.notEqual(after.displayKey, before.displayKey);
  assert.equal(after.objectKey, before.objectKey);
  assert.equal(now.likeCount, 1);
  await patch(ali, reel.id, { audio: { muted: true } });
  await w.s.pipeline.idle();
  now = await w.api(ali, "GET", `/reels/${reel.id}`);
  assert.equal(now.reel.audio, null);
  await patch(ali, reel.id, { audio: { original: true } });
  await w.s.pipeline.idle();
  now = await w.api(ali, "GET", `/reels/${reel.id}`);
  assert.equal(now.reel.audio.kind, "ORIGINAL");
});

test("[018-AC15] when the new audio fails, the old version of the Reel stays", async () => {
  const [ali] = await people("ali");
  const reel = await w.publish(ali, await w.clip(["red"], { hz: 440 }));
  const song = await w.addAudio(ali, await w.tone(880, 3));
  const before = await w.db.media.findFirst({ where: { postId: reel.id } });
  await w.db.post.update({
    where: { id: reel.id },
    data: {
      nextAudio: { audioId: "nothing", edit: { withAudio: true } },
      audioQueuedAt: new Date(),
    },
  });
  w.s.pipeline.enqueue(before.id);
  await w.s.pipeline.idle();
  const now = await w.api(ali, "GET", `/reels/${reel.id}`);
  const after = await w.db.media.findFirst({ where: { postId: reel.id } });
  assert.deepEqual(
    [now.state, now.audioChange, after.displayKey],
    ["PUBLISHED", "FAILED", before.displayKey],
  );
  assert.ok(song.id);
});

test("[018-AC16] [018-AC17] a comment may be only a sticker, an unknown sticker is refused", async () => {
  const [ali, vali] = await people("ali", "vali");
  const { id: postId } = await w.post(ali);
  const comment = await w.api(
    vali,
    "POST",
    "/comments",
    { postId, sticker: "heart" },
    201,
  );
  assert.deepEqual([comment.sticker, comment.body], ["heart", ""]);
  assert.equal(await w.status(vali, "POST", "/comments", { postId }), 400);
  assert.deepEqual(
    await w.code(vali, "POST", "/comments", { postId, sticker: "../x" }),
    [409, "STICKER_UNAVAILABLE"],
  );
  await w.api(ali, "PATCH", `/comments/${comment.id}`, { pinned: true });
  await w.api(ali, "DELETE", `/comments/${comment.id}`);
});

test("[018-AC18] [018-AC19] [018-AC20] [018-AC21] a shared collection: own items, own access, closed after removal", async () => {
  const [ali, vali, other] = await people("ali", "vali", "other");
  const secret = await w.person(`secret${(number += 1)}`, "PRIVATE");
  await w.follow(ali, vali);
  await w.follow(ali, secret);
  const { id } = await w.api(
    ali,
    "POST",
    "/collections",
    { name: "Сафар" },
    201,
  );
  const url = `/collections/${id}`;
  assert.deepEqual(await w.code(ali, "PUT", `${url}/members/${other.id}`), [
    409,
    "FRIEND_REQUIRED",
  ]);
  await w.api(ali, "PUT", `${url}/members/${vali.id}`);
  const saves = (who) => w.api(who, "GET", `/saves?collectionId=${id}`);
  assert.equal(
    await w.status(vali, "GET", `/saves?collectionId=${id}`),
    403,
    "an invitation alone opens nothing",
  );
  await w.api(vali, "POST", `${url}/accept`);
  const [open, hidden] = [await w.post(other), await w.post(secret)];
  await w.api(ali, "PUT", `${url}/posts/${hidden.id}`);
  await w.api(vali, "PUT", `${url}/posts/${open.id}`);
  const seen = (await saves(vali)).items;
  assert.equal(seen.length, 2);
  assert.equal(seen.find((one) => one.postId === hidden.id).post, null);
  assert.ok((await saves(ali)).items.every((one) => one.post));
  assert.equal(
    await w.status(vali, "DELETE", `${url}/posts/${hidden.id}`),
    403,
  );
  await w.api(ali, "DELETE", `${url}/posts/${open.id}`);
  assert.equal(await w.status(vali, "PATCH", url, { name: "x" }), 403);
  assert.equal(await w.status(other, "GET", `${url}/members`), 403);
  await w.api(ali, "DELETE", `${url}/members/${vali.id}`);
  assert.equal(await w.status(vali, "GET", `/saves?collectionId=${id}`), 403);
  await w.api(ali, "PUT", `${url}/members/${vali.id}`);
  await w.api(vali, "POST", `${url}/accept`);
  await w.api(ali, "PATCH", `/profiles/${vali.id}/restriction`, {
    blocked: true,
  });
  assert.equal(
    await w.db.collectionMember.count({ where: { collectionId: id } }),
    0,
  );
});

test("[018-AC18] a collection has up to 10 invited friends", async () => {
  const [ali] = await people("ali");
  const friends = await people(..."abcdefghijk");
  for (const friend of friends) await w.follow(ali, friend);
  const { id } = await w.api(
    ali,
    "POST",
    "/collections",
    { name: "Дӯстон" },
    201,
  );
  for (const friend of friends.slice(0, 10))
    await w.api(ali, "PUT", `/collections/${id}/members/${friend.id}`);
  assert.deepEqual(
    await w.code(ali, "PUT", `/collections/${id}/members/${friends[10].id}`),
    [409, "COLLECTION_FULL"],
  );
});

test("[018-AC22] [018-AC23] the server refuses a comment outside the chosen audience", async () => {
  const [ali, fan, idol, other] = await people("ali", "fan", "idol", "other");
  await w.follow(fan, ali);
  await w.follow(ali, idol);
  const { id: postId } = await w.post(ali);
  const say = (who) =>
    w.code(who, "POST", "/comments", { postId, body: "салом" });
  const set = (commentAudience) => patch(ali, postId, { commentAudience });
  const allowed = async () => {
    const list = [];
    for (const [name, who] of Object.entries({ ali, fan, idol, other })) {
      const [status, code] = await say(who);
      if (status === 201) list.push(name);
      else assert.ok(["COMMENTS_LIMITED", "COMMENTS_OFF"].includes(code));
      assert.equal((await read(who, postId)).canComment, status === 201);
    }
    return list;
  };
  assert.deepEqual(await allowed(), ["ali", "fan", "idol", "other"]);
  await set("FOLLOWERS");
  assert.deepEqual(await allowed(), ["ali", "fan"]);
  await set("FOLLOWING");
  assert.deepEqual(await allowed(), ["ali", "idol"]);
  await set("NOBODY");
  assert.deepEqual(await allowed(), []);
  assert.equal((await read(other, postId)).commentsOff, true);
});
