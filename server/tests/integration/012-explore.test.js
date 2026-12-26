import test, { after, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { TOPICS } from "../../src/services/topics.js";
import { makeImage } from "../helpers/env.js";
import { startReels } from "../helpers/reels.js";

let w;
let author;
before(async () => {
  w = await startReels();
  author = await w.person("author");
});
beforeEach(() => w.db.post.deleteMany());
after(() => w?.close());

let n = 0;
const person = () => w.person(`explore${++n}`);
const explore = (who, filter = "for-you") =>
  w.all(who, `/explore?filter=${filter}`, "posts");
const ids = (posts) => posts.map(({ id }) => id);

test("[012-AC18] the grid has every kind of post, no own posts, one large item per nine", async () => {
  const who = await person();
  const mine = await w.post(who);
  const kinds = [
    await w.post(author),
    await w.post(author, { video: true }),
    await w.reel(author),
  ];
  assert.deepEqual(ids(await explore(who)).sort(), ids(kinds).sort());
  assert.ok(!ids(await explore(who)).includes(mine.id));

  await w.db.post.deleteMany();
  for (let i = 0; i < 20; i++) await w.post(author);
  const fan = await person();
  const { posts, nextCursor } = await w.api(who, "GET", "/explore");
  // Ҷойи миёнаи гурӯҳи аввал машҳур мешавад.
  await w.api(fan, "POST", "/likes", { postId: posts[4].id });
  const again = await w.api(who, "GET", "/explore?filter=trending");
  assert.equal(posts.length, 18);
  assert.equal(again.posts[0].id, posts[4].id);
  assert.equal(again.posts[0].large, true);
  for (const page of [posts, again.posts])
    for (const start of [0, 9])
      assert.equal(
        page.slice(start, start + 9).filter((post) => post.large).length,
        1,
      );
  const rest = await w.api(who, "GET", `/explore?cursor=${nextCursor}`);
  assert.deepEqual(
    rest.posts.map((post) => post.large),
    [false, false],
    "a short tail has no large item",
  );
});

test("[012-AC19] [012-AC20] a grid item has everything the post window needs", async () => {
  const who = await person();
  const post = await w.post(author, { likesHidden: true });
  await w.api(await person(), "POST", "/likes", { postId: post.id });
  const [item] = await explore(who);
  assert.equal(item.likeCount, null, "a hidden number stays hidden");
  assert.equal(item.commentCount, 0);
  assert.equal(item.author.followStatus, null);
  await w.api(who, "POST", "/follows", { followingId: author.id });
  assert.equal((await explore(who))[0].author.followStatus, "ACCEPTED");
});

test("[012-AC23] [012-AC29] a category takes the author's topic or the hashtag, an empty one gives an empty list", async () => {
  const who = await person();
  const chosen = await w.post(author, { topics: ["FOOD"] });
  const tagged = await w.reel(author, { tags: ["хӯрок"] });
  const other = await w.post(author, { topics: ["CARS"] });
  assert.equal(TOPICS.length, 15);
  for (const topic of TOPICS) {
    const got = ids(await explore(who, topic)).sort();
    const want =
      topic === "FOOD"
        ? ids([chosen, tagged]).sort()
        : topic === "CARS"
          ? [other.id]
          : [];
    assert.deepEqual(got, want, topic);
  }
  assert.deepEqual(ids(await explore(who, "reels")), [tagged.id]);
  await w.api(await person(), "POST", "/likes", { postId: chosen.id });
  assert.deepEqual(ids(await explore(who, "FOOD")), ids([chosen, tagged]));
});

test("[012-AC24] a post takes up to three topics, and they are optional", async () => {
  const who = await person();
  const image = await makeImage(320, 320);
  const publish = async (topics, status) => {
    const mediaId = await w.put(who, "post-image", "image/jpeg", image);
    return w.api(
      who,
      "POST",
      "/posts",
      { caption: "", media: [{ id: mediaId }], topics },
      status,
    );
  };
  const made = await publish(["FOOD", "ART"], 201);
  await publish(undefined, 201);
  assert.deepEqual(
    (await w.db.postTopic.findMany({ where: { postId: made.id } }))
      .map((row) => row.topic)
      .sort(),
    ["ART", "FOOD"],
  );
  await publish(["FOOD", "ART", "CARS", "MUSIC"], 400);
  await publish(["OTHER"], 400);
});

test("[012-AC41] pages follow one list without repeats, also when new posts appear", async () => {
  const who = await person();
  for (let i = 0; i < 40; i++) await w.post(author);
  for (const filter of ["for-you", "trending"]) {
    const first = await w.api(who, "GET", `/explore?filter=${filter}`);
    const seen = ids(first.posts);
    const fresh = await w.post(author);
    let cursor = first.nextCursor;
    while (cursor) {
      const page = await w.api(
        who,
        "GET",
        `/explore?filter=${filter}&cursor=${cursor}`,
      );
      seen.push(...ids(page.posts));
      cursor = page.nextCursor;
    }
    assert.equal(new Set(seen).size, seen.length, "no repeats");
    assert.ok(!seen.includes(fresh.id));
    assert.ok(seen.length >= 40);
  }
});
