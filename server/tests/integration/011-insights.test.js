import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { startReels } from "../helpers/reels.js";

let w;
// 2026-12-20 01:30 дар Душанбе ҳанӯз 2026-12-19 20:30 UTC аст.
const NOW = "2026-12-19T20:30:00Z";
before(async () => {
  w = await startReels({ now: () => new Date(NOW) });
});
after(() => w?.close());

let n = 0;
const person = (visibility) => w.person(`stat${++n}`, visibility);
const business = async () => {
  const me = await person();
  await w.api(me, "POST", "/business", { category: "SHOP" });
  return me;
};
const photo = (author, data) => w.reel(author, { kind: "POST", ...data });
const summary = (who, period, zone = "Asia/Dushanbe") =>
  w.api(who, "GET", `/insights?period=${period}&timeZone=${zone}`);
const EMPTY = {
  views: 0,
  reach: 0,
  likes: 0,
  comments: 0,
  shares: 0,
  saves: 0,
  engagement: 0,
  profileViews: 0,
  followers: { gained: 0, lost: 0, net: 0 },
};
const numbers = ({ period: _, from: __, ...rest }) => rest;

test("[011-AC13] three views and one view of two accounts are Views 4 and Reach 2", async () => {
  const [me, a, b] = [await business(), await person(), await person()];
  const reel = await w.reel(me);
  for (const who of [a, a, a, b, me])
    await w.api(who, "POST", `/reels/${reel.id}/views`, {}, 201);
  const stat = await w.api(me, "GET", `/insights/posts/${reel.id}`);
  assert.deepEqual([stat.views, stat.reach], [4, 2]);
  const { views, reach } = await summary(me, "month");
  assert.deepEqual([views, reach], [4, 2]);
});

test("[011-AC16] [011-AC17] [011-AC18] day, week and month follow the owner's time zone", async () => {
  const [me, a, b] = [await business(), await person(), await person()];
  const [post, reel] = [await photo(me), await w.reel(me)];
  const story = await w.db.story.create({
    data: {
      authorId: me.id,
      postId: post.id,
      state: "PUBLISHED",
      expiresAt: new Date("2027-01-01"),
    },
  });
  // Дар Душанбе (UTC+5): имрӯз аз 12-19T19:00Z, ҳафта аз 12-13T19:00Z, моҳ аз 11-20T19:00Z.
  const today = new Date("2026-12-19T19:00:00Z");
  const yesterday = new Date("2026-12-19T18:59:59Z");
  const week = new Date("2026-12-13T19:00:00Z");
  const beforeWeek = new Date("2026-12-13T18:59:59Z");
  const month = new Date("2026-11-20T19:00:00Z");
  const old = new Date("2026-11-20T18:59:59Z");
  const times = [today, yesterday, week, beforeWeek, month, old];
  for (const createdAt of times) {
    const by = { accountId: a.id, createdAt };
    await w.db.postView.create({ data: { ...by, postId: reel.id } });
    await w.db.postShare.create({ data: { ...by, postId: post.id } });
    await w.db.profileView.create({
      data: { profileId: me.id, viewerId: a.id, createdAt },
    });
    await w.db.followEvent.create({
      data: { followerId: a.id, followingId: me.id, gained: true, createdAt },
    });
  }
  await w.db.followEvent.create({
    data: {
      followerId: a.id,
      followingId: me.id,
      gained: false,
      createdAt: today,
    },
  });
  await w.db.storyOpen.create({
    data: { storyId: story.id, accountId: b.id, createdAt: today },
  });
  await w.db.like.create({
    data: { postId: post.id, accountId: a.id, createdAt: today },
  });
  await w.db.save.create({
    data: { postId: post.id, accountId: a.id, createdAt: yesterday },
  });
  await w.db.comment.create({
    data: { postId: reel.id, authorId: b.id, body: "салом", createdAt: week },
  });

  const day = await summary(me, "day");
  assert.equal(day.from, today.toISOString());
  assert.deepEqual(numbers(day), {
    ...EMPTY,
    views: 2,
    reach: 2,
    likes: 1,
    shares: 1,
    engagement: 2,
    profileViews: 1,
    followers: { gained: 1, lost: 1, net: 0 },
  });
  assert.deepEqual(numbers(await summary(me, "week")), {
    views: 4,
    reach: 2,
    likes: 1,
    comments: 1,
    shares: 3,
    saves: 1,
    engagement: 6,
    profileViews: 3,
    followers: { gained: 3, lost: 1, net: 2 },
  });
  const full = await summary(me, "month");
  assert.equal(full.from, month.toISOString());
  assert.deepEqual([full.views, full.shares, full.followers.net], [6, 5, 4]);

  // Дар UTC ҳанӯз рӯзи 19-ум аст, пас дирӯзаи Душанбе ҳам «имрӯз» аст.
  assert.equal((await summary(me, "day", "UTC")).views, 3);
  // Минтақаи дар Settings интихобшуда аз минтақаи браузер болотар аст.
  await w.db.profile.update({
    where: { accountId: me.id },
    data: { timeZone: "UTC" },
  });
  assert.equal((await summary(me, "day")).views, 3);

  // Бекор кардани амал ва ҳазфи мавод оморро кам мекунад.
  await w.api(a, "DELETE", "/likes", { postId: post.id });
  assert.equal((await summary(me, "week")).likes, 0);
  await w.api(me, "DELETE", `/posts/${reel.id}`);
  assert.deepEqual(
    [(await summary(me, "month")).comments, (await summary(me, "month")).views],
    [0, 1],
  );
});

test("[011-AC16] a wrong period or time zone is refused", async () => {
  const me = await business();
  for (const query of [
    "period=year",
    "period=constructor",
    "period=day&timeZone=Nowhere/City",
    "period=day&timeZone=%2B05:00",
  ])
    assert.equal(await w.status(me, "GET", `/insights?${query}`), 400, query);
});

test("[011-AC20] an account without activity gets zeros", async () => {
  const me = await business();
  for (const period of ["day", "week", "month"])
    assert.deepEqual(numbers(await summary(me, period)), EMPTY);
  const reel = await w.reel(me);
  const stat = await w.api(me, "GET", `/insights/posts/${reel.id}`);
  assert.deepEqual(
    [stat.views, stat.reach, stat.watchedMs, stat.completedShare, stat.follows],
    [0, 0, 0, 0, 0],
  );
});

test("[011-AC21] [011-AC22] [011-AC23] numbers of a Reel equal the ones under it, with watch time, full views and follows", async () => {
  const [me, a, b, blocked, hidden] = [
    await business(),
    await person(),
    await person(),
    await person(),
    await person(),
  ];
  const reel = await w.reel(me);
  const watch = async (who, watchedMs) => {
    const { viewId } = await w.api(
      who,
      "POST",
      `/reels/${reel.id}/views`,
      {},
      201,
    );
    await w.api(who, "PATCH", `/reels/views/${viewId}`, { watchedMs });
  };
  await watch(a, 10_000);
  await watch(a, 2_000);
  await watch(b, 9_700);
  await watch(b, 1_300);
  for (const who of [me, a, b, blocked, hidden]) {
    await w.api(who, "POST", "/likes", { postId: reel.id });
    await w.api(who, "POST", "/saves", { postId: reel.id });
  }
  for (const who of [a, blocked])
    await w.api(
      who,
      "POST",
      "/comments",
      { postId: reel.id, body: "хуб" },
      201,
    );
  await w.api(a, "POST", "/reposts", { postId: reel.id, note: "" });
  await w.api(a, "POST", "/shares", {
    card: { kind: "REEL", id: reel.id },
    accountIds: [b.id, hidden.id],
    key: "one",
  });
  const follow = () =>
    w.api(b, "POST", "/follows", { followingId: me.id, fromPostId: reel.id });
  await follow();
  await w.api(b, "DELETE", `/follows/${me.id}`);
  await follow();
  await w.api(me, "PATCH", `/profiles/${blocked.id}/restriction`, {
    blocked: true,
  });
  await w.db.account.update({
    where: { id: hidden.id },
    data: { state: "DEACTIVATED" },
  });

  const stat = await w.api(me, "GET", `/insights/posts/${reel.id}`);
  const shown = await w.api(me, "GET", `/reels/${reel.id}`);
  assert.deepEqual(
    [stat.likes, stat.comments, stat.shares, stat.reposts],
    [shown.likeCount, shown.commentCount, shown.shareCount, shown.repostCount],
  );
  assert.deepEqual(
    {
      likes: stat.likes,
      comments: stat.comments,
      shares: stat.shares,
      saves: stat.saves,
      reposts: stat.reposts,
      engagement: stat.engagement,
      watchedMs: stat.watchedMs,
      completedShare: stat.completedShare,
      follows: stat.follows,
    },
    {
      likes: 3,
      comments: 1,
      shares: 2,
      saves: 3,
      reposts: 1,
      engagement: 9,
      watchedMs: 23_000,
      completedShare: 0.5,
      follows: 1,
    },
  );
  const post = await photo(me);
  const plain = await w.api(me, "GET", `/insights/posts/${post.id}`);
  assert.ok(!("watchedMs" in plain) && !("follows" in plain));
});

test("[011-AC21] the list has every published and archived post once, newest first", async () => {
  const me = await business();
  const made = [];
  for (let i = 0; i < 26; i++) made.unshift((await photo(me)).id);
  await w.reel(me, { state: "PROCESSING", publishedAt: null });
  await w.api(me, "POST", `/posts/${made[0]}/archive`, {});
  const first = await w.api(me, "GET", "/insights/posts");
  const second = await w.api(
    me,
    "GET",
    `/insights/posts?cursor=${first.nextCursor}`,
  );
  assert.deepEqual(
    [...first.items, ...second.items].map((item) => item.post.id),
    made,
  );
  assert.equal(second.nextCursor, null);
});

test("[011-AC24] only the owner of a Business account reads the numbers", async () => {
  const [me, rival, plain] = [
    await business(),
    await business(),
    await person(),
  ];
  const [reel, own] = [await w.reel(me), await w.reel(plain)];
  const urls = ["/insights", "/insights/posts", `/insights/posts/${own.id}`];
  for (const url of urls)
    assert.deepEqual(await w.code(plain, "GET", url), [403, "BUSINESS_ONLY"]);
  // Маводи бегона ва номавҷуд як хел ҷавоб медиҳанд.
  for (const id of [reel.id, "none"])
    assert.deepEqual(await w.code(rival, "GET", `/insights/posts/${id}`), [
      403,
      "FORBIDDEN",
    ]);
  for (const url of [...urls, "/business"])
    assert.equal((await w.s.call(null, "GET", `/api${url}`)).status, 401);
  // Баъди бозгашт ба Personal омор баста мешавад.
  await w.api(me, "DELETE", "/business");
  assert.equal(await w.status(me, "GET", "/insights"), 403);
});
