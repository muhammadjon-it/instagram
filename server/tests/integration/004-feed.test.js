import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { makeAccount, startStack } from "../helpers/env.js";

let s;
let me;
let ali;
let vali;
let sami;
before(async () => {
  s = await startStack();
  me = await makeAccount(s.db, "f_me");
  ali = await makeAccount(s.db, "f_ali");
  vali = await makeAccount(s.db, "f_vali", "PRIVATE");
  sami = await makeAccount(s.db, "f_sami");
});
after(() => s?.close());

const T = Date.now() - 1_000_000;
const post = (author, minute, data = {}) =>
  s.db.post.create({
    data: {
      authorId: author.id,
      state: "PUBLISHED",
      createdAt: new Date(T),
      publishedAt: new Date(T + minute * 1000),
      ...data,
    },
  });
const follow = (to, status = "ACCEPTED") =>
  s.db.follow.create({
    data: { followerId: me.id, followingId: to.id, status },
  });
const feed = async (cursor = "") => {
  const { status, body } = await s.call(
    me.id,
    "GET",
    `/api/feed?cursor=${cursor}`,
  );
  assert.equal(status, 200, JSON.stringify(body));
  return body;
};
// Тавсияҳо дар 012-feed.test.js санҷида мешаванд, ин ҷо танҳо постҳои обунаҳо.
const ids = async () =>
  (await feed()).posts.filter((p) => !p.suggested).map((p) => p.id);
const hasNew = async (after) =>
  (await s.call(me.id, "GET", `/api/feed/new?after=${after ?? ""}`)).body
    .hasNew;
const reset = async () => {
  await s.db.post.deleteMany();
  await s.db.follow.deleteMany();
  await s.db.restriction.deleteMany();
};

test("[004-AC16] only published posts of accepted follows, by publication time", async () => {
  await reset();
  assert.deepEqual(await feed(), {
    posts: [],
    nextCursor: null,
    topCursor: null,
  });
  await follow(ali);
  await follow(vali, "PENDING");
  // Видеои дер тайёршуда: пештар сохта шуд, дертар нашр шуд.
  const late = await post(ali, 9, { createdAt: new Date(T - 5000) });
  const early = await post(ali, 5);
  await post(ali, 7, { state: "PROCESSING", publishedAt: null });
  await post(ali, 7, { state: "FAILED", publishedAt: null });
  await post(ali, 7, { state: "ARCHIVED" });
  await post(me, 8);
  await post(sami, 8);
  const secret = await post(vali, 10);
  assert.deepEqual(await ids(), [late.id, early.id]);
  await s.db.follow.updateMany({
    where: { followingId: vali.id },
    data: { status: "ACCEPTED" },
  });
  assert.deepEqual(await ids(), [secret.id, late.id, early.id]);
  const [first] = (await feed()).posts;
  assert.equal(first.author.username, "f_vali");
  assert.equal((await s.call(null, "GET", "/api/feed")).status, 401);
});

test("[004-AC16] [004-AC28] muted and blocked authors leave the feed", async () => {
  await reset();
  await follow(ali);
  await follow(sami);
  await post(ali, 1);
  const kept = await post(sami, 2);
  const restrict = (body) =>
    s.call(me.id, "PATCH", `/api/profiles/${ali.id}/restriction`, body);
  await restrict({ mutedStories: true });
  assert.equal((await ids()).length, 2);
  await restrict({ mutedPosts: true });
  assert.deepEqual(await ids(), [kept.id]);
  await restrict({ mutedPosts: false });
  assert.equal((await ids()).length, 2);
  await restrict({ blocked: true });
  assert.deepEqual(await ids(), [kept.id]);
});

test("[004-AC17] unfollowed account leaves the feed", async () => {
  await reset();
  await follow(ali);
  await post(ali, 1);
  assert.equal((await ids()).length, 1);
  await s.call(me.id, "DELETE", `/api/follows/${ali.id}`);
  assert.deepEqual(await ids(), []);
});

test("[004-AC18] pages neither repeat nor lose posts", async () => {
  await reset();
  await follow(ali);
  const all = [];
  // Ҳар се пост дар як лаҳза нашр шудааст.
  for (let i = 0; i < 25; i += 1)
    all.push((await post(ali, Math.floor(i / 3))).id);
  const seen = [];
  const sizes = [];
  let cursor;
  do {
    const page = await feed(cursor);
    seen.push(...page.posts.map((p) => p.id));
    sizes.push(page.posts.length);
    cursor = page.nextCursor;
    if (sizes.length === 1) await post(ali, 500);
  } while (cursor);
  assert.deepEqual(sizes, [10, 10, 5]);
  assert.deepEqual([...seen].sort(), [...all].sort());
  const bad = await s.call(me.id, "GET", "/api/feed?cursor=abc");
  assert.deepEqual(
    [bad.status, bad.body.fieldErrors.cursor.code],
    [400, "INVALID"],
  );
});

test("[004-AC22] hasNew tells only about posts above the top one", async () => {
  await reset();
  await follow(ali);
  assert.equal(await hasNew(null), false);
  await post(ali, 1);
  assert.equal(await hasNew(null), true);
  const { topCursor } = await feed();
  assert.equal(await hasNew(topCursor), false);
  await post(sami, 5);
  assert.equal(await hasNew(topCursor), false);
  await post(ali, 5);
  assert.equal(await hasNew(topCursor), true);
});
