import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { makeAccount, startStack } from "../helpers/env.js";

let s;
let ali;
let vali;
let sami;
before(async () => {
  s = await startStack();
  ali = (await makeAccount(s.db, "l_ali")).id;
  vali = (await makeAccount(s.db, "l_vali")).id;
  sami = (await makeAccount(s.db, "l_sami")).id;
});
after(() => s?.close());

const makePost = async (data = {}) =>
  (
    await s.db.post.create({
      data: {
        authorId: ali,
        state: "PUBLISHED",
        publishedAt: new Date(),
        ...data,
      },
    })
  ).id;
const ok = async (...args) => {
  const { status, body } = await s.call(...args);
  assert.equal(status, 200, JSON.stringify(body));
  return body;
};
const read = (user, id) => ok(user, "GET", `/api/posts/${id}`);
const like = (user, postId) => s.call(user, "POST", "/api/likes", { postId });
const unlike = (user, postId) =>
  s.call(user, "DELETE", "/api/likes", { postId });
const likers = (user, postId, cursor = "") =>
  s.call(user, "GET", `/api/likes?postId=${postId}&cursor=${cursor}`);
const block = (ownerId, targetId, blocked) =>
  ok(ownerId, "PATCH", `/api/profiles/${targetId}/restriction`, { blocked });
const answer = ({ status, body: { requestId, ...body } }) => ({ status, body });

test("[006-AC1] post and feed carry the counts and the viewer's own state", async () => {
  const id = await makePost();
  await s.db.follow.create({ data: { followerId: vali, followingId: ali } });
  await like(vali, id);
  await s.db.save.create({ data: { postId: id, accountId: vali } });
  await s.db.repost.create({ data: { postId: id, accountId: sami } });
  await s.db.comment.create({
    data: { postId: id, authorId: sami, body: "Салом" },
  });
  const expected = { likeCount: 1, commentCount: 1, repostCount: 1 };
  const inFeed = (await ok(vali, "GET", "/api/feed")).posts.find(
    (post) => post.id === id,
  );
  for (const post of [await read(vali, id), inFeed]) {
    const { likeCount, commentCount, repostCount } = post;
    assert.deepEqual({ likeCount, commentCount, repostCount }, expected);
    assert.deepEqual(post.viewer, {
      liked: true,
      saved: true,
      reposted: false,
      repostNote: null,
    });
    assert.equal(post.canRepost, true);
  }
  assert.deepEqual((await read(sami, id)).viewer, {
    liked: false,
    saved: false,
    reposted: true,
    repostNote: null,
  });
  assert.equal((await unlike(vali, id)).status, 200);
  const after = await read(vali, id);
  assert.deepEqual([after.likeCount, after.viewer.liked], [0, false]);
});

test("[006-AC3] 8 likes at the same moment give one like", async () => {
  const id = await makePost();
  const answers = await Promise.all(
    Array.from({ length: 8 }, () => like(vali, id)),
  );
  for (const { status, body } of answers)
    assert.deepEqual([status, body.likeCount], [200, 1]);
  assert.equal(await s.db.like.count({ where: { postId: id } }), 1);
});

test("[006-AC5] people who liked come by pages without repeats", async () => {
  const id = await makePost();
  const createdAt = new Date();
  for (let i = 0; i < 32; i++) {
    const { id: accountId } = await makeAccount(s.db, `l_many${i}`);
    await s.db.like.create({ data: { postId: id, accountId, createdAt } });
  }
  const first = (await likers(vali, id)).body;
  const second = (await likers(vali, id, first.nextCursor)).body;
  assert.equal(first.accounts.length, 30);
  assert.equal(second.nextCursor, null);
  const names = [...first.accounts, ...second.accounts].map((a) => a.username);
  assert.equal(new Set(names).size, 32);
  assert.deepEqual(Object.keys(first.accounts[0]).sort(), [
    "avatarMediaId",
    "displayName",
    "followStatus",
    "id",
    "isMe",
    "username",
    "visibility",
  ]);
});

test("[006-AC39] a hidden count and list are only for the author", async () => {
  const id = await makePost({ likesHidden: true });
  assert.equal((await like(vali, id)).body.likeCount, null);
  const other = await read(vali, id);
  assert.deepEqual([other.likeCount, other.viewer.liked], [null, true]);
  const { posts } = await ok(vali, "GET", "/api/feed");
  assert.equal(posts.find((post) => post.id === id).likeCount, null);
  assert.equal((await likers(vali, id)).status, 403);
  assert.equal((await read(ali, id)).likeCount, 1);
  assert.equal((await likers(ali, id)).body.accounts.length, 1);
});

test("[006-AC42] without access like and list are refused, removing one's own like works", async () => {
  const id = await makePost();
  await like(sami, id);
  const none = answer(await s.call(sami, "GET", "/api/posts/nothing"));
  assert.equal(none.status, 403);
  await s.db.post.update({ where: { id }, data: { state: "ARCHIVED" } });
  assert.deepEqual(answer(await like(vali, id)), none);
  assert.deepEqual(answer(await likers(sami, id)), none);
  assert.deepEqual(answer(await unlike(sami, id)), {
    status: 200,
    body: { postId: id, liked: false },
  });
  assert.equal(await s.db.like.count({ where: { postId: id } }), 0);
});

test("[006-AC47] blocked people do not see each other's likes and comments under a third person's post", async () => {
  const id = await makePost();
  await like(vali, id);
  await like(sami, id);
  const { id: parentId } = await s.db.comment.create({
    data: { postId: id, authorId: sami, body: "Салом" },
  });
  await s.db.comment.create({
    data: { postId: id, authorId: ali, parentId, body: "Ҷавоб" },
  });
  const counts = async (user) => {
    const { likeCount, commentCount } = await read(user, id);
    return [likeCount, commentCount];
  };
  const names = async (user) =>
    (await likers(user, id)).body.accounts.map((a) => a.id).sort();
  await block(vali, sami, true);
  assert.deepEqual(await counts(vali), [1, 0]);
  assert.deepEqual(await counts(sami), [1, 2]);
  assert.deepEqual(await counts(ali), [2, 2]);
  assert.deepEqual(await names(vali), [vali]);
  assert.deepEqual(await names(sami), [sami]);
  await block(vali, sami, false);
  assert.deepEqual(await counts(vali), [2, 2]);
  await block(ali, vali, true);
  assert.equal((await like(vali, id)).status, 403);
  await block(ali, vali, false);
});

test("[006-AC39] [006-AC47] the profile grid hides the same counts as the post", async () => {
  const id = await makePost({ likesHidden: true });
  const open = await makePost();
  for (const user of [vali, sami])
    for (const postId of [id, open]) await like(user, postId);
  const item = async (viewer, postId) =>
    (await ok(viewer, "GET", `/api/profiles/${ali}/content/posts`)).items.find(
      (one) => one.id === postId,
    );
  assert.equal((await item(vali, id)).likeCount, null);
  assert.equal((await item(vali, id)).liked, true);
  assert.equal((await item(ali, id)).likeCount, 2);
  assert.equal((await item(vali, open)).likeCount, 2);
  await block(vali, sami, true);
  assert.equal((await item(vali, open)).likeCount, 1);
  assert.equal((await item(ali, open)).likeCount, 2);
  await block(vali, sami, false);
});
