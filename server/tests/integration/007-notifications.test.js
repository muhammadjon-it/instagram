import test, { before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { makeAccount, makeImage, startStack } from "../helpers/env.js";

let s;
let ali;
let vali;
let sami;
let post;
before(async () => {
  s = await startStack();
  ali = (await makeAccount(s.db, "n_ali")).id;
  vali = (await makeAccount(s.db, "n_vali")).id;
  sami = (await makeAccount(s.db, "n_sami", "PRIVATE")).id;
});
after(() => s?.close());
beforeEach(async () => {
  for (const model of ["notification", "follow", "restriction", "post"])
    await s.db[model].deleteMany();
  await s.db.account.updateMany({ data: { state: "ACTIVE" } });
  await s.db.account.update({
    where: { id: sami },
    data: { visibility: "PRIVATE" },
  });
  await s.db.profile.updateMany({ data: { mutedNotifications: [] } });
  post = await makePost(ali);
});

const makePost = async (authorId, data = {}) =>
  (
    await s.db.post.create({
      data: {
        authorId,
        state: "PUBLISHED",
        publishedAt: new Date(),
        ...data,
      },
    })
  ).id;
const ok = async (...args) => {
  const { status, body } = await s.call(...args);
  assert.ok([200, 201].includes(status), `${status} ${JSON.stringify(body)}`);
  return body;
};
const list = async (user, query = "") =>
  (await ok(user, "GET", `/api/notifications${query}`)).notifications;
const kinds = async (user) =>
  (await list(user)).map((row) => `${row.actor.username}:${row.kind}`).sort();
const unread = async (user) =>
  (await ok(user, "GET", "/api/auth/me")).unread.notifications;
const like = (user, postId) => ok(user, "POST", "/api/likes", { postId });
const unlike = (user, postId) => ok(user, "DELETE", "/api/likes", { postId });
const comment = (user, body, parentId, postId = post) =>
  ok(user, "POST", "/api/comments", { postId, body, parentId });
const follow = (user, followingId) =>
  ok(user, "POST", "/api/follows", { followingId });
const restrict = (user, target, body) =>
  ok(user, "PATCH", `/api/profiles/${target}/restriction`, body);

test("[007-AC1] every action of another person gives one notification", async () => {
  await like(vali, post);
  const { id } = await comment(vali, "Зебо");
  await ok(vali, "POST", "/api/reposts", { postId: post });
  await follow(vali, ali);
  assert.deepEqual(await kinds(ali), [
    "n_vali:COMMENT",
    "n_vali:FOLLOW",
    "n_vali:LIKE",
    "n_vali:REPOST",
  ]);
  await ok(ali, "PUT", `/api/comments/${id}/like`);
  await comment(ali, "Раҳмат @n_sami", id);
  assert.deepEqual(await kinds(vali), ["n_ali:COMMENT_LIKE", "n_ali:REPLY"]);
  assert.deepEqual(await kinds(sami), ["n_ali:MENTION"]);
  assert.equal(
    (await list(ali)).find((row) => row.kind === "COMMENT").text,
    "Зебо",
  );
});

test("[007-AC1] a request, its acceptance, and a switch to Public", async () => {
  await follow(vali, sami);
  assert.deepEqual(await kinds(sami), ["n_vali:FOLLOW_REQUEST"]);
  await ok(sami, "PATCH", "/api/follows/decision", {
    followerId: vali,
    accepted: true,
  });
  assert.deepEqual(await kinds(sami), []);
  assert.deepEqual(await kinds(vali), ["n_sami:FOLLOW_ACCEPTED"]);
  await follow(ali, sami);
  await ok(sami, "PATCH", `/api/accounts/${sami}/visibility`, {
    visibility: "PUBLIC",
  });
  assert.deepEqual(await kinds(ali), ["n_sami:FOLLOW_ACCEPTED"]);
  assert.deepEqual(await kinds(sami), []);
});

test("[007-AC2] own actions are silent", async () => {
  await like(ali, post);
  const { id } = await comment(ali, "Худам @n_ali");
  await comment(ali, "Боз", id);
  await ok(ali, "PUT", `/api/comments/${id}/like`);
  await ok(ali, "POST", "/api/reposts", { postId: post });
  assert.deepEqual(await list(ali), []);
});

test("[007-AC3] eight likes at once, unlike and like again stay one read row", async () => {
  await Promise.all(Array.from({ length: 8 }, () => like(vali, post)));
  const [first, ...rest] = await list(ali);
  assert.equal(rest.length, 0);
  await ok(ali, "POST", `/api/notifications/${first.id}/read`);
  await unlike(vali, post);
  assert.deepEqual(await list(ali), []);
  await like(vali, post);
  const again = await list(ali);
  assert.deepEqual(
    again.map(({ id, read, createdAt }) => ({ id, read, createdAt })),
    [{ id: first.id, read: true, createdAt: first.createdAt }],
  );
});

test("[007-AC3] cancelled follow, repost, comment like and deleted comment leave the list", async () => {
  await follow(vali, ali);
  await ok(vali, "POST", "/api/reposts", { postId: post });
  const { id } = await comment(vali, "Салом");
  assert.equal(await unread(ali), 3);
  await ok(ali, "PUT", `/api/comments/${id}/like`);
  await ok(ali, "DELETE", `/api/comments/${id}/like`);
  await ok(vali, "DELETE", `/api/follows/${ali}`);
  await ok(vali, "DELETE", `/api/reposts/${post}`);
  await ok(vali, "DELETE", `/api/comments/${id}`);
  assert.equal(await unread(ali), 0);
  assert.deepEqual(await list(vali), []);
});

test("[007-AC4] one comment tells one person once, by the closest reason", async () => {
  await comment(vali, "@n_ali бин");
  assert.deepEqual(await kinds(ali), ["n_vali:COMMENT"]);
  const own = await comment(ali, "Шарҳи ман");
  await comment(vali, "@n_ali ҷавоб", own.id);
  assert.deepEqual(await kinds(ali), ["n_vali:COMMENT", "n_vali:REPLY"]);
});

test("[007-AC5] a mention reaches only people who can see the post", async () => {
  const closed = await makePost(sami);
  await s.db.follow.create({
    data: { followerId: vali, followingId: sami, status: "ACCEPTED" },
  });
  const edit = (caption) =>
    ok(sami, "PATCH", `/api/posts/${closed}`, { caption });
  await edit("@n_vali ва @n_ali, a@n_ali");
  assert.deepEqual(await kinds(vali), ["n_sami:MENTION"]);
  assert.deepEqual(await kinds(ali), []);
  // Акнун Алӣ дастрасӣ дорад, вале номи ӯ нав нест.
  await s.db.follow.create({
    data: { followerId: ali, followingId: sami, status: "ACCEPTED" },
  });
  await edit("@n_vali ва @n_ali, таҳрир");
  assert.deepEqual(await kinds(ali), []);
  await edit("танҳо матн");
  assert.deepEqual(await kinds(vali), []);
});

test("[007-AC5] a caption mention is sent when the file is ready", async () => {
  const file = await s.put(
    ali,
    "post-image",
    "image/jpeg",
    await makeImage(400, 400),
  );
  await ok(ali, "POST", "/api/posts", {
    media: [{ id: file.id }],
    caption: "Бо @N_Vali дар #Душанбе",
  });
  for (let i = 0; i < 100 && !(await list(vali)).length; i += 1)
    await new Promise((resolve) => setTimeout(resolve, 100));
  assert.deepEqual(await kinds(vali), ["n_ali:MENTION"]);
  assert.equal(await s.db.postTag.count({ where: { tag: "душанбе" } }), 1);
});

test("[007-AC6] pages run from new to old without repeats", async () => {
  const date = new Date();
  for (let i = 0; i < 25; i += 1)
    await s.db.notification.create({
      data: {
        recipientId: ali,
        actorId: vali,
        kind: "LIKE",
        targetKey: `p${i}`,
        createdAt: new Date(date - Math.floor(i / 2) * 1000),
      },
    });
  const first = await ok(ali, "GET", "/api/notifications");
  const second = await ok(
    ali,
    "GET",
    `/api/notifications?cursor=${first.nextCursor}`,
  );
  assert.equal(first.notifications.length, 20);
  assert.equal(second.nextCursor, null);
  const all = [...first.notifications, ...second.notifications];
  assert.equal(new Set(all.map((row) => row.id)).size, 25);
  const dates = all.map((row) => row.createdAt);
  assert.deepEqual(dates, dates.toSorted().reverse());
});

test("[007-AC7] [007-AC11] reading one lowers the count, reading all makes it zero", async () => {
  await like(vali, post);
  await follow(vali, ali);
  await comment(vali, "Салом");
  assert.equal(await unread(ali), 3);
  const [row] = await list(ali);
  const path = `/api/notifications/${row.id}/read`;
  assert.equal((await s.call(vali, "POST", path)).status, 403);
  assert.deepEqual(await ok(ali, "POST", path), { unread: 2 });
  assert.deepEqual(await ok(ali, "POST", path), { unread: 2 });
  assert.deepEqual(await ok(ali, "POST", "/api/notifications/read"), {
    unread: 0,
  });
  assert.ok((await list(ali)).every((item) => item.read));
});

test("[007-AC8] a lost post has no preview and no text", async () => {
  const closed = await makePost(sami);
  await s.db.follow.create({
    data: { followerId: vali, followingId: sami, status: "ACCEPTED" },
  });
  await comment(sami, "@n_vali махфӣ", undefined, closed);
  const [seen] = await list(vali);
  assert.equal(seen.available, true);
  assert.equal(seen.post.id, closed);
  await ok(sami, "DELETE", `/api/follows/followers/${vali}`);
  const [lost] = await list(vali);
  assert.deepEqual(
    { post: lost.post, available: lost.available, text: lost.text },
    { post: null, available: false, text: null },
  );
});

test("[007-AC9] Following shows only followed people", async () => {
  await like(vali, post);
  await s.db.follow.create({
    data: { followerId: ali, followingId: sami, status: "ACCEPTED" },
  });
  await like(sami, post);
  const rows = await list(ali, "?filter=following");
  assert.deepEqual(
    rows.map((row) => row.actor.id),
    [sami],
  );
  assert.equal((await list(ali, "?filter=all")).length, 2);
  const wrong = await s.call(ali, "GET", "/api/notifications?filter=x");
  assert.equal(wrong.status, 400);
});

test("[007-AC13] block and a hidden account leave the list and the count", async () => {
  await like(vali, post);
  await follow(vali, ali);
  await restrict(ali, vali, { blocked: true });
  assert.deepEqual([await list(ali), await unread(ali)], [[], 0]);
  await restrict(ali, vali, { blocked: false });
  // Обуна бо Block қатъ шуд, лайк боқӣ аст.
  assert.deepEqual(await kinds(ali), ["n_vali:LIKE"]);
  await restrict(vali, ali, { blocked: true });
  assert.equal(await unread(ali), 0);
  await restrict(vali, ali, { blocked: false });
  await s.db.account.update({
    where: { id: vali },
    data: { state: "DEACTIVATED" },
  });
  assert.equal(await unread(ali), 0);
});

test("[007-AC13] nobody is told about block, restrict and mute", async () => {
  await restrict(ali, vali, { restricted: true, mutedPosts: true });
  await restrict(ali, vali, { blocked: true });
  assert.equal(await s.db.notification.count(), 0);
});

test("[007-AC14] a waiting comment tells nobody until it is approved", async () => {
  await s.db.account.update({
    where: { id: sami },
    data: { visibility: "PUBLIC" },
  });
  const root = await comment(sami, "Аввал");
  await s.db.notification.deleteMany();
  await restrict(ali, vali, { restricted: true });
  const { id } = await comment(vali, "Ҷавоб", root.id);
  assert.equal(await s.db.notification.count(), 0);
  await ok(ali, "PATCH", `/api/comments/${id}`, { approved: true });
  assert.deepEqual(await kinds(sami), ["n_vali:REPLY"]);
  assert.deepEqual(await kinds(ali), []);
});

test("[005-AC32] [007-AC15] a switched off kind is not made, old rows stay", async () => {
  await like(vali, post);
  const saved = await ok(ali, "PATCH", "/api/settings", {
    mutedNotifications: ["LIKE", "FOLLOW_REQUEST"],
  });
  assert.deepEqual(saved.mutedNotifications, ["LIKE", "FOLLOW_REQUEST"]);
  await like(vali, await makePost(ali));
  await comment(vali, "Салом");
  assert.deepEqual(await kinds(ali), ["n_vali:COMMENT", "n_vali:LIKE"]);
  await ok(sami, "PATCH", "/api/settings", {
    mutedNotifications: ["FOLLOW_REQUEST"],
  });
  await follow(vali, sami);
  assert.deepEqual(await kinds(sami), []);
  const { items } = await ok(sami, "GET", "/api/follows/requests");
  assert.equal(items.length, 1);
  for (const value of [["NOPE"], ["LIKE", "LIKE"], "LIKE", null]) {
    const { status } = await s.call(ali, "PATCH", "/api/settings", {
      mutedNotifications: value,
    });
    assert.equal(status, 400);
  }
});
