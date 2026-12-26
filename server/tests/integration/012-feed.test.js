import test, { after, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { startReels } from "../helpers/reels.js";

let w;
let clock = new Date();
before(async () => {
  w = await startReels({ now: () => clock });
});
beforeEach(async () => {
  clock = new Date();
  await w.db.post.deleteMany();
});
after(() => w?.close());

let n = 0;
const person = (visibility) => w.person(`home${++n}`, visibility);
const home = (who, variant = "for-you") =>
  w.all(who, `/feed?variant=${variant}`, "posts");
const ids = (posts) => posts.map(({ id }) => id);
const view = (who, post) =>
  w.api(who, "POST", `/posts/${post.id}/views`, {}, 201);
const repost = (who, post, note) =>
  w.api(who, "POST", "/reposts", { postId: post.id, note });

test("[012-AC1] For You, Following and Favorites are three feeds, Following keeps its old rule", async () => {
  const [me, friend, stranger] = [
    await person(),
    await person(),
    await person(),
  ];
  await w.follow(me, friend);
  const a = await w.post(friend);
  const b = await w.post(stranger);
  assert.deepEqual(ids(await home(me)), [a.id, b.id]);
  assert.deepEqual(ids(await home(me, "following")), [a.id]);
  assert.deepEqual(ids(await w.all(me, "/feed", "posts")), [a.id]);
  assert.deepEqual(ids(await home(me, "favorites")), []);
});

test("[012-AC2] first the unseen posts of follows and own posts of the last day, newest first", async () => {
  const [me, open, closed, waiting, stranger] = [
    await person(),
    await person(),
    await person("PRIVATE"),
    await person("PRIVATE"),
    await person(),
  ];
  await w.follow(me, open);
  await w.follow(me, closed);
  await w.follow(me, waiting, "PENDING");
  const first = await w.post(open);
  const second = await w.post(closed);
  await w.post(waiting);
  const suggested = await w.post(stranger);
  const at = (hours) => new Date(clock.getTime() - hours * 3600_000);
  const own = await w.post(me, { publishedAt: at(23) });
  await w.post(me, { publishedAt: at(25) });
  assert.deepEqual(ids(await home(me)), [
    own.id,
    second.id,
    first.id,
    suggested.id,
  ]);
  await view(me, first);
  // Нашри дидашудаи обунаи Public ба қисми тавсия мегузарад (012-AC3).
  assert.deepEqual(ids(await home(me)), [
    own.id,
    second.id,
    suggested.id,
    first.id,
  ]);
});

test("[012-AC3] suggested: unseen, then the score, then a repost of a follow, then newer", async () => {
  const [me, friend, stranger] = [
    await person(),
    await person(),
    await person(),
  ];
  await w.follow(me, friend);
  const [plain, reposted, food, newest, seen] = [
    await w.post(stranger),
    await w.post(stranger),
    await w.post(stranger, { topics: ["FOOD"] }),
    await w.post(stranger),
    await w.post(stranger, { topics: ["FOOD"] }),
  ];
  await w.api(me, "POST", "/likes", { postId: seen.id });
  await view(me, seen);
  await repost(friend, reposted);
  assert.deepEqual(
    ids(await home(me)),
    ids([food, reposted, newest, plain, seen]),
  );
});

test("[012-AC4] [012-AC5] a post reposted by several follows comes once, with the name and the note", async () => {
  const [me, ali, vali, stranger, closed] = [
    await person(),
    await person(),
    await person(),
    await person(),
    await person(),
  ];
  for (const friend of [ali, vali, closed]) await w.follow(me, friend);
  const post = await w.post(stranger);
  await repost(ali, post, "Бинед!");
  await repost(vali, post);
  const [item, ...rest] = await home(me);
  assert.equal(rest.length, 0);
  assert.deepEqual(item.repostedBy, {
    username: vali.username,
    note: null,
    count: 2,
  });
  await w.api(vali, "DELETE", `/reposts/${post.id}`);
  assert.deepEqual((await home(me))[0].repostedBy, {
    username: ali.username,
    note: "Бинед!",
    count: 1,
  });
  await w.api(ali, "DELETE", `/reposts/${post.id}`);
  assert.equal((await home(me))[0].repostedBy, null);
  // Бознашри ҳисоби хомӯш ё Mute нишон дода намешавад.
  await repost(closed, post);
  await w.api(me, "PATCH", `/profiles/${closed.id}/restriction`, {
    mutedPosts: true,
  });
  assert.equal((await home(me))[0].repostedBy, null);
});

test("[012-AC6] a Reel is in Home only with Share to Feed, in Explore always", async () => {
  const [me, stranger] = [await person(), await person()];
  const shared = await w.reel(stranger, { inFeed: true });
  const closed = await w.reel(stranger, { inFeed: false });
  assert.deepEqual(ids(await home(me)), [shared.id]);
  assert.deepEqual(
    ids(await w.all(me, "/explore?filter=reels", "posts")).sort(),
    [shared.id, closed.id].sort(),
  );
});

test("[012-AC7] every post tells the follow status of its author", async () => {
  const [me, open, closed] = [
    await person(),
    await person(),
    await person("PRIVATE"),
  ];
  const post = await w.post(open);
  const status = async () =>
    (await w.api(me, "GET", `/posts/${post.id}`)).author.followStatus;
  assert.equal(await status(), null);
  await w.api(me, "POST", "/follows", { followingId: open.id });
  assert.equal(await status(), "ACCEPTED");
  await w.follow(me, closed, "PENDING");
});

test("[012-AC9] new posts are asked for every feed separately", async () => {
  const [me, ali, vali] = [await person(), await person(), await person()];
  await w.follow(me, ali);
  await w.follow(me, vali);
  await w.api(me, "PUT", `/favorites/${ali.id}`);
  await w.post(ali);
  await w.post(vali);
  const check = async (variant, after) =>
    (await w.api(me, "GET", `/feed/new?variant=${variant}&after=${after}`))
      .hasNew;
  const top = {};
  for (const variant of ["for-you", "following", "favorites"]) {
    const page = await w.api(me, "GET", `/feed?variant=${variant}`);
    top[variant] = page.topCursor;
    assert.equal(await check(variant, page.topCursor), false, variant);
  }
  await w.post(vali);
  assert.equal(await check("for-you", top["for-you"]), true);
  assert.equal(await check("following", top.following), true);
  assert.equal(await check("favorites", top.favorites), false);
});

test("[012-AC41] pages of For You have no repeats and keep the order", async () => {
  const [me, friend, stranger] = [
    await person(),
    await person(),
    await person(),
  ];
  await w.follow(me, friend);
  for (let i = 0; i < 12; i++) await w.post(friend);
  for (let i = 0; i < 12; i++) await w.post(stranger);
  const got = await home(me);
  assert.equal(new Set(ids(got)).size, 24);
  assert.ok(got.slice(0, 12).every((post) => post.authorId === friend.id));
  assert.ok(got.slice(12).every((post) => post.authorId === stranger.id));
});
