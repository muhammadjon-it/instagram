import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { makeAccount, startStack } from "../helpers/env.js";

let s;
let ali;
let vali;
let sami;
before(async () => {
  s = await startStack();
  [ali, vali, sami] = await Promise.all(
    ["m_ali", "m_vali", "m_sami"].map(
      async (name) => (await makeAccount(s.db, name)).id,
    ),
  );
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
  assert.ok(status < 300, JSON.stringify(body));
  return body;
};
const answer = ({ status, body: { requestId, ...body } }) => ({ status, body });
const nothing = async (user) =>
  answer(await s.call(user, "GET", "/api/posts/nothing"));
const setState = (id, state) =>
  s.db.post.update({ where: { id }, data: { state } });
const block = (ownerId, targetId, blocked) =>
  ok(ownerId, "PATCH", `/api/profiles/${targetId}/restriction`, { blocked });
const report = (user, kind, targetId, reason = "SPAM") =>
  s.call(user, "POST", "/api/reports", { kind, targetId, reason });
const comment = async (authorId, postId) =>
  (await s.db.comment.create({ data: { postId, authorId, body: "Салом" } })).id;
const feed = async (user) => (await ok(user, "GET", "/api/feed")).posts;
const inFeed = async (user) => (await feed(user)).map((post) => post.id);
const hasNew = async (user, after) =>
  (await ok(user, "GET", `/api/feed/new?after=${after}`)).hasNew;
const follow = (followerId) =>
  s.db.follow.upsert({
    where: { followerId_followingId: { followerId, followingId: ali } },
    create: { followerId, followingId: ali },
    update: {},
  });
const act = (user, id, action) =>
  s.call(user, "POST", `/api/posts/${id}/${action}`);

test("[006-AC31] one report per person and target, with reason and time", async () => {
  const id = await makePost();
  const commentId = await comment(ali, id);
  const first = answer(await report(vali, "POST", id));
  assert.equal(first.status, 201);
  assert.deepEqual(answer(await report(vali, "POST", id, "HATE")), first);
  await report(sami, "POST", id, "OTHER");
  await report(vali, "COMMENT", commentId, "FALSE_INFO");
  const rows = await s.db.report.findMany({
    where: { targetId: { in: [id, commentId] } },
    orderBy: { createdAt: "asc" },
  });
  assert.deepEqual(
    rows.map((row) => [row.reporterId, row.kind, row.reason]),
    [
      [vali, "POST", "SPAM"],
      [sami, "POST", "OTHER"],
      [vali, "COMMENT", "FALSE_INFO"],
    ],
  );
  assert.ok(rows.every((row) => row.createdAt instanceof Date));
  for (const bad of [
    await report(vali, "POST", id, "BORING"),
    await report(vali, "ACCOUNT", id),
    await report(vali, "POST"),
    await report(ali, "POST", id),
    await report(ali, "COMMENT", commentId),
  ])
    assert.equal(bad.status, 400);
  const seen = JSON.stringify(await ok(ali, "GET", `/api/posts/${id}`));
  assert.ok(!/report/i.test(seen));
  await ok(ali, "DELETE", `/api/posts/${id}`);
  assert.equal(await s.db.report.count({ where: { targetId: id } }), 2);
});

test("[006-AC32] a hidden post leaves only one person's feed and is not new", async () => {
  await follow(vali);
  await follow(sami);
  const old = await makePost({ publishedAt: new Date(Date.now() - 5000) });
  const { topCursor } = await ok(vali, "GET", "/api/feed");
  const id = await makePost({ publishedAt: new Date(Date.now() + 1000) });
  assert.equal(await hasNew(vali, topCursor), true);
  const url = `/api/hidden-posts/${id}`;
  for (let i = 0; i < 2; i++) await ok(vali, "PUT", url);
  const ids = await inFeed(vali);
  assert.deepEqual([ids.includes(id), ids.includes(old)], [false, true]);
  assert.equal(await hasNew(vali, topCursor), false);
  assert.ok((await inFeed(sami)).includes(id));
  assert.equal((await s.call(vali, "GET", `/api/posts/${id}`)).status, 200);
  await ok(vali, "DELETE", url);
  assert.ok((await inFeed(vali)).includes(id));
});

test("[006-AC34] about an account: only month and year, no email or birth date", async () => {
  await s.db.account.update({
    where: { id: ali },
    data: {
      createdAt: new Date("2025-03-17"),
      birthDate: new Date("2000-01-02"),
    },
  });
  assert.deepEqual(await ok(vali, "GET", `/api/accounts/${ali}/about`), {
    username: "m_ali",
    displayName: null,
    avatarMediaId: null,
    joined: "2025-03",
  });
  await block(ali, sami, true);
  const url = `/api/accounts/${ali}/about`;
  assert.equal((await s.call(sami, "GET", url)).status, 404);
  await block(ali, sami, false);
});

test("[006-AC42] without access hide and report are refused", async () => {
  const id = await makePost();
  const commentId = await comment(ali, id);
  await setState(id, "ARCHIVED");
  const none = await nothing(vali);
  for (const refused of [
    await s.call(vali, "PUT", `/api/hidden-posts/${id}`),
    await report(vali, "POST", id),
    await report(vali, "COMMENT", commentId),
    await report(vali, "COMMENT", "nothing"),
  ])
    assert.deepEqual(answer(refused), none);
});

test("[006-AC37] [006-AC40] an archived post is closed for others and leaves the pinned ones", async () => {
  await follow(vali);
  const id = await makePost();
  const { id: mediaId } = await s.db.media.create({
    data: {
      ownerId: ali,
      kind: "post-image",
      mimeType: "image/webp",
      byteSize: 1n,
      objectKey: `m/${id}`,
      state: "PUBLISHED",
      postId: id,
      position: 0,
    },
  });
  const pin = (postId) =>
    s.call(ali, "PUT", `/api/profiles/${ali}/pins/posts/${postId}`);
  const others = [await makePost(), await makePost(), await makePost()];
  for (const one of [id, others[0], others[1]])
    assert.equal((await pin(one)).status, 200);
  assert.equal((await pin(others[2])).status, 409);
  for (let i = 0; i < 2; i++)
    assert.equal((await act(ali, id, "archive")).body.state, "ARCHIVED");
  assert.equal((await pin(others[2])).status, 200);
  const none = await nothing(vali);
  for (const url of [`/api/posts/${id}`, `/api/media/${mediaId}`])
    assert.deepEqual(answer(await s.call(vali, "GET", url)), none);
  assert.ok(!(await inFeed(vali)).includes(id));
  const archived = async (user) =>
    (await ok(user, "GET", "/api/posts/archived")).posts.map((p) => p.id);
  assert.ok((await archived(ali)).includes(id));
  assert.deepEqual(await archived(vali), []);
  await s.db.post.updateMany({ data: { pinnedAt: null } });
});

test("[006-AC37] the archive comes by pages without repeats", async () => {
  const { id: owner } = await makeAccount(s.db, "m_owner");
  const publishedAt = new Date();
  for (let i = 0; i < 26; i++)
    await makePost({ authorId: owner, state: "ARCHIVED", publishedAt });
  const page = (cursor) =>
    ok(owner, "GET", `/api/posts/archived?cursor=${cursor}`);
  const first = await page("");
  const second = await page(first.nextCursor);
  assert.deepEqual([first.posts.length, second.posts.length], [24, 2]);
  const ids = [...first.posts, ...second.posts].map((post) => post.id);
  assert.equal(new Set(ids).size, 26);
});

test("[006-AC38] a restored post returns to its place with likes and comments and is not new", async () => {
  await follow(vali);
  const at = (ms) => new Date(Date.now() + ms);
  const below = await makePost({ publishedAt: at(10_000) });
  const id = await makePost({ publishedAt: at(20_000) });
  await ok(vali, "POST", "/api/likes", { postId: id });
  await comment(vali, id);
  const before = await ok(vali, "GET", `/api/posts/${id}`);
  await act(ali, id, "archive");
  const { topCursor } = await ok(vali, "GET", "/api/feed");
  assert.equal((await act(ali, id, "restore")).body.state, "PUBLISHED");
  assert.equal(await hasNew(vali, topCursor), false);
  assert.deepEqual((await inFeed(vali)).slice(0, 2), [id, below]);
  assert.deepEqual(await ok(vali, "GET", `/api/posts/${id}`), before);
});

test("[006-AC39] [006-AC44] only the author hides likes, archives and restores", async () => {
  const id = await makePost();
  await ok(vali, "POST", "/api/likes", { postId: id });
  assert.equal((await act(vali, id, "archive")).status, 403);
  await ok(ali, "PATCH", `/api/posts/${id}`, { likesHidden: true });
  assert.equal((await ok(vali, "GET", `/api/posts/${id}`)).likeCount, null);
  await ok(ali, "PATCH", `/api/posts/${id}`, { likesHidden: false });
  assert.equal((await ok(vali, "GET", `/api/posts/${id}`)).likeCount, 1);
  await act(ali, id, "archive");
  assert.equal((await act(vali, id, "restore")).status, 403);
  const row = await s.db.post.findUnique({ where: { id } });
  assert.equal(row.state, "ARCHIVED");
  await setState(id, "PROCESSING");
  assert.equal((await act(ali, id, "archive")).status, 409);
});
