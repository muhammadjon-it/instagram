import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { makeAccount, startStack } from "../helpers/env.js";

let s;
const T = Date.now() - 10 * 3_600_000;
let count = 0;
before(async () => {
  s = await startStack();
});
after(() => s?.close());

const person = (visibility) =>
  makeAccount(s.db, `r_${(count += 1)}`, visibility);
const people = (n) => Promise.all(Array.from({ length: n }, () => person()));
const post = (author, minute, data = {}) =>
  s.db.post.create({
    data: {
      authorId: author.id,
      state: "PUBLISHED",
      createdAt: new Date(T),
      publishedAt: new Date(T + minute * 60_000),
      ...data,
    },
  });
const follow = (from, to, status = "ACCEPTED") =>
  s.db.follow.create({
    data: { followerId: from.id, followingId: to.id, status },
  });
const ok = async (user, path) => {
  const { status, body } = await s.call(user.id, "GET", path);
  assert.equal(status, 200, JSON.stringify(body));
  return body;
};
const feed = (user, cursor = "") => ok(user, `/api/feed?cursor=${cursor}`);
const all = async (user) => {
  const pages = [];
  let cursor;
  do {
    const page = await feed(user, cursor);
    pages.push(page.posts);
    cursor = page.nextCursor;
  } while (cursor);
  return pages;
};
const reset = () => s.db.post.deleteMany();
const kinds = (posts) => posts.map((p) => (p.suggested ? "R" : "F")).join("");

test("[012-AC1] [012-AC5] suggestions stand between followed posts, then only suggestions, 10 a page, no repeats", async () => {
  await reset();
  const [me, ali, vali, ...others] = await people(7);
  await follow(me, ali);
  await follow(me, vali);
  const mine = [];
  for (let i = 0; i < 9; i += 1)
    mine.push((await post(i % 2 ? ali : vali, i)).id);
  for (let i = 0; i < 16; i += 1) await post(others[i % 4], i);
  await post(me, 50);
  const pages = await all(me);
  assert.deepEqual(
    pages.map((page) => page.length),
    [10, 10, 5],
  );
  assert.equal(kinds(pages[0]), "FFRFFFRFFR");
  assert.equal(kinds(pages[1]), "FFRRRRRRRR");
  const list = pages.flat();
  assert.deepEqual(
    list.filter((p) => !p.suggested).map((p) => p.id),
    mine.reverse(),
  );
  assert.equal(new Set(list.map((p) => p.id)).size, 25);
  assert.equal(list.find((p) => p.suggested).followStatus, null);
});

test("[012-AC2] [012-AC3] without follows the feed is full, by likes and comments, authors take turns", async () => {
  await reset();
  const [me, ali, vali, sami] = await people(4);
  assert.deepEqual(await feed(me), {
    posts: [],
    nextCursor: null,
    topCursor: null,
  });
  const plain = await post(ali, 1);
  const loved = await post(vali, 1);
  const talked = await post(sami, 1);
  for (const { id } of [ali, sami])
    await s.db.like.create({ data: { postId: loved.id, accountId: id } });
  for (let i = 0; i < 2; i += 1)
    await s.db.comment.create({
      data: { postId: talked.id, authorId: ali.id, body: "Салом" },
    });
  const { posts, topCursor } = await feed(me);
  assert.deepEqual(
    posts.map((p) => p.id),
    [talked.id, loved.id, plain.id],
  );
  assert.equal(topCursor, null);
  assert.equal(
    (await ok(me, "/api/feed/new?after=")).hasNew,
    false,
    "suggestions are not «new posts»",
  );
  for (let i = 0; i < 30; i += 1) await post([ali, ali, vali][i % 3], 5 + i);
  const authors = (await all(me)).flat().map((p) => p.authorId);
  assert.equal(authors.length, 33);
  // Вақте танҳо постҳои як муаллиф мондаанд, иваз кардан имкон надорад.
  const mixed = authors.slice(0, authors.lastIndexOf(vali.id));
  assert.equal(
    mixed.some((id, i) => i && id === mixed[i - 1]),
    false,
  );
});

test("[012-AC3] two followed posts of one account do not stand side by side while others remain", async () => {
  await reset();
  const [me, ali, vali, sami] = await people(4);
  for (const author of [ali, vali, sami]) await follow(me, author);
  const authors = [ali, ali, ali, ali, vali, vali, vali, sami, sami, sami];
  for (const [i, author] of authors.entries()) await post(author, 60 - i);
  const list = (await all(me)).flat();
  assert.equal(new Set(list.map((p) => p.id)).size, 10);
  assert.equal(list[0].authorId, ali.id);
  const row = list.map((p) => p.authorId);
  assert.equal(
    row.some((id, i) => i && id === row[i - 1]),
    false,
  );
});

test("[012-AC4] private, blocked, muted, inactive and hidden never come as suggestions", async () => {
  await reset();
  const me = await person();
  const closed = await person("PRIVATE");
  const [blocked, blocker, muted, restricted, asleep, fine] = await people(6);
  const secret = await post(closed, 9);
  const good = await post(fine, 1);
  const hidden = await post(fine, 2);
  for (const author of [blocked, blocker, muted, restricted, asleep])
    await post(author, 5);
  await post(fine, 3, { state: "ARCHIVED" });
  const restrict = (owner, target, data) =>
    s.db.restriction.create({
      data: { ownerId: owner.id, targetId: target.id, ...data },
    });
  await restrict(me, blocked, { blocked: true });
  await restrict(blocker, me, { blocked: true });
  await restrict(me, muted, { mutedPosts: true });
  await restrict(me, restricted, { restricted: true });
  await s.db.account.update({
    where: { id: asleep.id },
    data: { state: "DEACTIVATED" },
  });
  await s.call(me.id, "PUT", `/api/hidden-posts/${hidden.id}`);
  const ids = async () => (await all(me)).flat().map((p) => p.id);
  assert.deepEqual(await ids(), [good.id]);
  const row = await follow(me, closed, "PENDING");
  assert.deepEqual(await ids(), [good.id]);
  await s.db.follow.update({
    where: { id: row.id },
    data: { status: "ACCEPTED" },
  });
  assert.deepEqual(await ids(), [secret.id, good.id]);
});

test("[012-AC5] likes and new posts between two pages do not repeat posts, a wrong cursor is refused", async () => {
  await reset();
  const [me, ...others] = await people(5);
  for (let i = 0; i < 20; i += 1) await post(others[i % 4], i);
  const first = await feed(me);
  await post(others[0], 590);
  for (const { id } of (await s.db.post.findMany()).slice(0, 12))
    await s.db.like.create({ data: { postId: id, accountId: others[1].id } });
  const second = await feed(me, first.nextCursor);
  const ids = [...first.posts, ...second.posts].map((p) => p.id);
  assert.equal(new Set(ids).size, 20);
  assert.equal(second.nextCursor, null);
  for (const bad of ["abc", "9~1~~~", "1~2~x~y~z"])
    assert.equal(
      (await s.call(me.id, "GET", `/api/feed?cursor=${bad}`)).status,
      400,
    );
});

test("[012-AC8] accounts: friends of my follows first, never followed, asked, blocked or me", async () => {
  await s.db.account.deleteMany({ where: { username: { startsWith: "r_" } } });
  const [me, friend, near, famous, followed, blocked, x, y] = await people(8);
  const closed = await person("PRIVATE");
  const asked = await person("PRIVATE");
  await follow(me, friend);
  await follow(me, followed);
  await follow(me, asked, "PENDING");
  for (const target of [near, closed]) await follow(friend, target);
  await follow(x, famous);
  await follow(y, famous);
  await s.db.restriction.create({
    data: { ownerId: blocked.id, targetId: me.id, blocked: true },
  });
  const { accounts } = await ok(me, "/api/follows/suggestions");
  const names = accounts.map((a) => a.username);
  assert.deepEqual(names.slice(0, 2), [near.username, famous.username]);
  assert.deepEqual(
    [accounts[0].followedBy, accounts[0].mutualCount, accounts[0].followStatus],
    [friend.username, 1, null],
  );
  // Обуначиёни ҳисоби пӯшида махфианд.
  assert.equal(accounts.find((a) => a.id === closed.id).followedBy, null);
  for (const { username } of [me, friend, followed, asked, blocked])
    assert.equal(names.includes(username), false, username);
  assert.equal(
    (await s.call(null, "GET", "/api/follows/suggestions")).status,
    401,
  );
});
