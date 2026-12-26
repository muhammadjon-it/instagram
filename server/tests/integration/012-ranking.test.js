import test, { after, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { postScores, readTaste } from "../../src/services/interest.js";
import { trendScores } from "../../src/services/trending.js";
import { startReels } from "../helpers/reels.js";

let w;
let author;
let clock = new Date();
before(async () => {
  w = await startReels({ now: () => clock });
  author = await w.person("author");
});
beforeEach(() => w.db.post.deleteMany());
after(() => w?.close());

let n = 0;
const person = () => w.person(`rank${++n}`);
const explore = async (who, filter = "for-you") =>
  (await w.all(who, `/explore?filter=${filter}`, "posts")).map(({ id }) => id);
const score = async (who, post) =>
  (await postScores(w.db, who.id, [post.id])).get(post.id);
const view = async (who, post, watchedMs) => {
  const { viewId } = await w.api(
    who,
    "POST",
    `/posts/${post.id}/views`,
    {},
    201,
  );
  if (watchedMs)
    await w.api(who, "PATCH", `/reels/views/${viewId}`, { watchedMs });
};
const like = (who, post) => w.api(who, "POST", "/likes", { postId: post.id });

test("[012-AC25] unseen first, then the topic score, then popularity, then newer", async () => {
  const [who, other] = [await person(), await person()];
  const make = (topics) => w.post(author, { topics });
  const [old, popular, food, seen, fresh] = [
    await make(["CARS"]),
    await make(["CARS"]),
    await make(["FOOD"]),
    await make(["FOOD"]),
    await make(["CARS"]),
  ];
  const before = await explore(other);
  await like(who, seen);
  await view(who, seen);
  for (const fan of [await person(), await person(), await person()])
    await w.db.save.create({
      data: { accountId: fan.id, postId: popular.id, createdAt: clock },
    });
  assert.deepEqual(await explore(who), [
    food.id,
    popular.id,
    fresh.id,
    old.id,
    seen.id,
  ]);
  // Лайки who ба тартиби other танҳо ҳамчун машҳурӣ мерасад, на ҳамчун завқ.
  assert.equal((await readTaste(w.db, other.id)).size, 0);
  assert.equal(before.length, 5);
});

test("[012-AC26] a full and a repeated view of a one-video post give points, a photo and a carousel do not", async () => {
  const same = await w.post(author, { topics: ["FOOD"] });
  const video = await w.post(author, { topics: ["FOOD"], video: true });
  const photo = await w.post(author, { topics: ["FOOD"] });
  const carousel = await w.post(author, { topics: ["FOOD"], video: true });
  await w.db.media.create({
    data: {
      ownerId: author.id,
      postId: carousel.id,
      kind: "post",
      mimeType: "video/mp4",
      byteSize: 1,
      durationMs: 10_000,
      state: "PUBLISHED",
      position: 1,
    },
  });
  const watch = async (post, times) => {
    const who = await person();
    const got = [];
    for (let i = 0; i < times; i++) {
      await view(who, post);
      await w.db.postView.updateMany({
        where: { accountId: who.id, postId: post.id },
        data: { completed: true },
      });
      got.push(await score(who, same));
    }
    return got;
  };
  assert.deepEqual(await watch(video, 3), [4, 7, 7]);
  assert.deepEqual(await watch(photo, 2), [0, 0]);
  assert.deepEqual(await watch(carousel, 2), [0, 0]);
});

test("[012-AC27] Trending: every act counts, the last hour more, the author's own acts never", async () => {
  const hour = 60 * 60_000;
  const at = (hours) => new Date(clock.getTime() - hours * hour);
  const make = () => w.post(author, { publishedAt: at(10) });
  const [quiet, active, own] = [await make(), await make(), await make()];
  const fan = await person();
  const act = (post, hours, accountId = fan.id) =>
    w.db.like.create({
      data: { accountId, postId: post.id, createdAt: at(hours) },
    });
  await act(quiet, 5);
  await act(active, 0.5);
  await act(own, 0.5, author.id);
  const ids = [quiet.id, active.id, own.id];
  const scores = await trendScores(w.db, ids, clock);
  assert.ok(scores.get(active.id) > scores.get(quiet.id));
  assert.ok(scores.get(quiet.id) > 0);
  assert.equal(scores.get(own.id), 0);
  assert.deepEqual(await explore(await person(), "trending"), [
    active.id,
    quiet.id,
    own.id,
  ]);

  // Вазни ҳар амал ва таъсири вақт.
  const one = async (create, publishedAt = at(10)) => {
    const post = await w.post(author, { publishedAt });
    await create({ postId: post.id, createdAt: at(5) });
    return (await trendScores(w.db, [post.id], clock)).get(post.id);
  };
  const by = { accountId: fan.id };
  const liked = await one((row) =>
    w.db.like.create({ data: { ...row, ...by } }),
  );
  const ratio = async (create) =>
    Math.round(((await one(create)) / liked) * 10) / 10;
  assert.equal(
    await ratio((row) =>
      w.db.comment.create({ data: { ...row, authorId: fan.id, body: "a" } }),
    ),
    2,
  );
  assert.equal(
    await ratio((row) =>
      w.db.comment.create({
        data: { ...row, authorId: fan.id, body: "a", hidden: true },
      }),
    ),
    0,
  );
  assert.equal(
    await ratio((row) => w.db.save.create({ data: { ...row, ...by } })),
    3,
  );
  assert.equal(
    await ratio((row) => w.db.postShare.create({ data: { ...row, ...by } })),
    3,
  );
  assert.equal(
    await ratio((row) => w.db.postView.create({ data: { ...row, ...by } })),
    0.2,
  );
  const older = await one(
    (row) => w.db.like.create({ data: { ...row, ...by } }),
    at(48),
  );
  assert.ok(older < liked, "an older post is lower");
});

test("[012-AC28] a new account gets topics in turn, the first act makes the order personal", async () => {
  const who = await person();
  const posts = {};
  for (const topic of ["FOOD", "FOOD", "FOOD", "CARS", "ART"])
    (posts[topic] ??= []).push(await w.post(author, { topics: [topic] }));
  const topicOf = (id) =>
    Object.keys(posts).find((topic) => posts[topic].some((p) => p.id === id));
  const first = (await explore(who)).map(topicOf);
  assert.equal(new Set(first.slice(0, 3)).size, 3);
  assert.deepEqual(first.slice(3), ["FOOD", "FOOD"]);
  await like(who, posts.FOOD[0]);
  assert.deepEqual((await explore(who)).map(topicOf).slice(0, 3), [
    "FOOD",
    "FOOD",
    "FOOD",
  ]);
});

test("[012-AC34] [012-AC35] [012-AC32] Reset starts the taste again, keeps the acts and what was seen", async () => {
  const who = await person();
  const [liked, food, art] = [
    await w.post(author, { topics: ["FOOD"] }),
    await w.post(author, { topics: ["FOOD"] }),
    await w.post(author, { topics: ["ART"] }),
  ];
  await like(who, liked);
  await w.api(who, "POST", "/saves", { postId: liked.id });
  await w.api(who, "POST", "/follows", { followingId: author.id });
  await view(who, liked);
  await w.api(who, "PUT", `/posts/${liked.id}/preference`, {
    kind: "INTERESTED",
  });
  const friend = await person();
  const share = (key) =>
    w.api(who, "POST", "/shares", {
      card: { kind: "POST", id: liked.id },
      accountIds: [friend.id],
      key,
    });
  await share("1");
  assert.equal(await score(who, food), 5 + 10 + 5 + 10 + 8);
  assert.deepEqual(await explore(who), [food.id, art.id, liked.id]);
  const { nextCursor } = await w.api(who, "GET", "/feed?variant=for-you");
  assert.equal(nextCursor, null);

  await new Promise((done) => setTimeout(done, 5));
  await w.api(who, "POST", "/recommendations/reset");
  assert.equal((await readTaste(w.db, who.id)).size, 0);
  assert.equal((await explore(who)).at(-1), liked.id, "seen stays seen");
  for (const model of ["like", "save", "postPreference"])
    assert.equal(
      await w.db[model].count({ where: { accountId: who.id } }),
      1,
      model,
    );
  assert.equal(await w.db.follow.count({ where: { followerId: who.id } }), 1);

  // Амалҳои баъди Reset боз хол медиҳанд, такрори ҳамон амал низ.
  await share("2");
  assert.equal(await score(who, food), 8);
  await w.api(who, "PUT", `/posts/${liked.id}/preference`, {
    kind: "INTERESTED",
  });
  assert.equal(await score(who, food), 18);
  await like(who, art);
  assert.equal(await score(who, art), 5);
  await w.api(who, "DELETE", `/posts/${liked.id}/preference`);
  assert.equal(await score(who, food), 8);
});

test("[012-AC34] Reset drops the ready lists of this account only", async () => {
  const [who, other] = [await person(), await person()];
  for (let i = 0; i < 20; i++) await w.post(author);
  const key = async (user) => (await w.api(user, "GET", "/explore")).nextCursor;
  const [mine, theirs] = [await key(who), await key(other)];
  await w.api(who, "POST", "/recommendations/reset");
  const next = async (user, cursor) =>
    w.api(user, "GET", `/explore?cursor=${cursor}`);
  // Рӯйхати нав аз аввал: саҳифаи пурраи 18-та ба ҷойи дутои боқимонда.
  assert.equal((await next(who, mine)).posts.length, 18);
  assert.equal((await next(other, theirs)).posts.length, 2);
});
