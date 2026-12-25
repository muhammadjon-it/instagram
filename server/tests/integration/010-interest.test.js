import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { postScores } from "../../src/services/interest.js";
import { startReels } from "../helpers/reels.js";

let w;
let author;
before(async () => {
  w = await startReels();
  author = await w.person("author");
});
after(() => w?.close());

let n = 0;
const person = () => w.person(`user${++n}`);
const score = async (who, post) =>
  (await postScores(w.db, who.id, [post.id])).get(post.id);
const list = async (who, tab = "for-you") => {
  const ids = [];
  let cursor = "";
  do {
    const page = await w.api(who, "GET", `/reels?tab=${tab}&cursor=${cursor}`);
    ids.push(...page.reels.map(({ id }) => id));
    cursor = page.nextCursor;
  } while (cursor);
  return ids;
};
const watch = async (who, reel, watchedMs = 10_000) => {
  const { viewId } = await w.api(
    who,
    "POST",
    `/reels/${reel.id}/views`,
    {},
    201,
  );
  return w.api(who, "PATCH", `/reels/views/${viewId}`, { watchedMs });
};

// Ҷадвали R-068 ва R-069: амал, хол ва бекоркунӣ.
const ACTS = [
  ["save", 10, ["POST", "/saves"], ["DELETE", "/saves/:id"]],
  ["comment", 6, ["POST", "/comments", { text: "салом" }], null],
  ["like", 5, ["POST", "/likes"], ["DELETE", "/likes", { inBody: true }]],
  ["repost", 5, ["POST", "/reposts"], ["DELETE", "/reposts/:id"]],
  [
    "interested",
    10,
    ["PUT", "/posts/:id/preference", { kind: "INTERESTED" }],
    ["DELETE", "/posts/:id/preference"],
  ],
  [
    "not interested",
    -15,
    ["PUT", "/posts/:id/preference", { kind: "NOT_INTERESTED" }],
    ["DELETE", "/posts/:id/preference"],
  ],
  ["hide", -20, ["PUT", "/hidden-posts/:id"], ["DELETE", "/hidden-posts/:id"]],
];

test("[010-AC31] [010-AC32] every action gives its weight to the topic and takes it back", async () => {
  for (const [name, weight, act, undo] of ACTS) {
    const who = await person();
    const [acted, same, other] = [
      await w.reel(author, { topics: ["FOOD"] }),
      await w.reel(author, { tags: ["food"] }),
      await w.reel(author, { topics: ["ART"] }),
    ];
    const plain = await w.reel(author);
    const send = async ([method, url, body = {}]) => {
      const res = await w.s.call(
        who.id,
        method,
        `/api${url.replace(":id", acted.id)}`,
        method === "DELETE" && !body.inBody
          ? undefined
          : { postId: acted.id, body: body.text, ...body },
      );
      assert.ok(res.status < 300, `${name}: ${JSON.stringify(res.body)}`);
    };
    await send(act);
    assert.equal(await score(who, same), weight, `${name}: same topic`);
    assert.equal(await score(who, other), 0, `${name}: other topic`);
    assert.equal(await score(who, plain), 0, `${name}: no topic`);
    if (!undo) continue;
    await send(undo);
    assert.equal(await score(who, same), 0, `${name}: undone`);
  }
});

test("[010-AC31] share counts once, a full view +4, a repeated one +3, follow +5 for the last 10 posts", async () => {
  const who = await person();
  const friend = await person();
  const reel = await w.reel(author, { topics: ["CARS"] });
  const same = await w.reel(author, { topics: ["CARS", "MUSIC"] });
  for (const key of ["1", "2"])
    await w.api(who, "POST", "/shares", {
      card: { kind: "REEL", id: reel.id },
      accountIds: [friend.id],
      key,
    });
  assert.equal(await score(who, same), 8);
  assert.deepEqual((await watch(who, reel, 5000)).completed, false);
  assert.equal(await score(who, same), 8, "half a view");
  assert.equal((await watch(who, reel, 9600)).completed, true);
  assert.equal(await score(who, same), 8 + 4 + 3);
  await watch(who, reel);
  assert.equal(await score(who, same), 8 + 4 + 3, "each kind once per Reel");

  const star = await person();
  const old = await w.reel(star, { topics: ["ANIMALS"] });
  for (let i = 0; i < 9; i++) await w.reel(star, { topics: ["NATURE"] });
  const fan = await person();
  await w.api(fan, "POST", "/follows", { followingId: star.id });
  assert.equal(await score(fan, old), 5, "10 posts: all count");
  await w.reel(star, { topics: ["NATURE"] });
  assert.equal(await score(fan, old), 0, "the 11th from the end does not");
  await w.api(fan, "DELETE", `/follows/${star.id}`);
  const nature = await w.reel(star, { topics: ["NATURE"] });
  assert.equal(await score(fan, nature), 0);
});

test("[010-AC31] For You: new first, inside them by score and then by time", async () => {
  await w.db.post.deleteMany();
  const who = await person();
  const make = (topics) => w.reel(author, { topics });
  const [a, b, c, d] = [
    await make(["FOOD"]),
    await make([]),
    await make(["ART"]),
    await make([]),
  ];
  const liked = await make(["FOOD"]);
  await w.api(who, "POST", "/likes", { postId: liked.id });
  await watch(who, liked);
  await watch(who, d, 100);
  // liked ва a — FOOD (+5+4); liked ва d дидашудаанд.
  assert.deepEqual(await list(who), [a.id, c.id, b.id, liked.id, d.id]);
});

test("[010-AC32] Hide, Don't suggest, Private and Block beat any score, and can be undone", async () => {
  await w.db.post.deleteMany();
  const who = await person();
  const star = await person();
  const [one, two] = [
    await w.reel(star, { topics: ["FOOD"] }),
    await w.reel(star, { topics: ["FOOD"] }),
  ];
  await w.api(who, "POST", "/saves", { postId: one.id });
  await w.api(who, "PUT", `/hidden-posts/${two.id}`);
  assert.deepEqual(await list(who), [one.id]);
  await w.api(who, "DELETE", `/hidden-posts/${two.id}`);
  await w.api(who, "POST", "/follows", { followingId: star.id });
  await w.api(who, "DELETE", `/profiles/${star.id}/suggestions`);
  assert.deepEqual(await list(who), []);
  assert.equal((await list(who, "following")).length, 2, "the follow stays");
  await w.api(who, "PUT", `/profiles/${star.id}/suggestions`);
  assert.equal((await list(who)).length, 2);
  await w.db.account.update({
    where: { id: star.id },
    data: { visibility: "PRIVATE" },
  });
  assert.deepEqual(await list(who), [], "even for an accepted follower");
  assert.equal((await list(who, "following")).length, 2);
});

test("[010-AC33] every start of playback is one view, the author's own is not", async () => {
  const who = await person();
  const reel = await w.reel(author);
  for (let i = 0; i < 3; i++) await watch(who, reel, 100);
  const own = await w.api(author, "POST", `/reels/${reel.id}/views`, {}, 201);
  assert.equal(own.viewId, null);
  assert.equal(await w.db.postView.count({ where: { postId: reel.id } }), 3);
  const { viewId } = await w.api(
    who,
    "POST",
    `/reels/${reel.id}/views`,
    {},
    201,
  );
  await w.api(who, "PATCH", `/reels/views/${viewId}`, { watchedMs: 5000 });
  const less = await w.api(who, "PATCH", `/reels/views/${viewId}`, {
    watchedMs: 100,
  });
  assert.equal(less.watchedMs, 5000);
  const more = await w.api(who, "PATCH", `/reels/views/${viewId}`, {
    watchedMs: 999_999,
  });
  assert.equal(more.watchedMs, 10_000);
  assert.equal(
    await w.status(author, "PATCH", `/reels/views/${viewId}`, {
      watchedMs: 1,
    }),
    403,
  );
  assert.equal(
    await w.status(who, "PATCH", `/reels/views/${viewId}`, {
      watchedMs: -1,
    }),
    400,
  );
});

test("[010-AC34] [010-AC35] history shows each Reel once, filters, clears, and keeps the statistics", async () => {
  await w.db.post.deleteMany();
  const who = await person();
  const other = await person();
  const [a, b, c] = [
    await w.reel(author),
    await w.reel(other),
    await w.reel(author),
  ];
  for (const reel of [a, b, c, a]) await watch(who, reel);
  const history = async (query = "", viewer = who) =>
    (await w.api(viewer, "GET", `/reels/history?${query}`)).items.map(
      ({ reel }) => reel.id,
    );
  assert.deepEqual(await history(), [a.id, c.id, b.id]);
  assert.deepEqual(await history("", other), []);
  assert.deepEqual(await history("author=@AUTHOR"), [a.id, c.id]);
  await w.db.postView.updateMany({
    where: { postId: b.id },
    data: { createdAt: new Date("2026-06-15T12:00:00Z") },
  });
  assert.deepEqual(
    await history("from=2026-06-15T00:00:00Z&to=2026-06-16T00:00:00Z"),
    [b.id],
  );
  assert.equal(await w.status(who, "GET", "/reels/history?from=x"), 400);
  await w.api(who, "DELETE", `/reels/history/${a.id}`);
  assert.deepEqual(await history(), [c.id, b.id]);
  // Барои For You он боз нодида аст.
  assert.equal((await list(who))[0], a.id);
  await w.api(who, "DELETE", "/reels/history");
  assert.deepEqual(await history(), []);
  assert.equal(await w.db.postView.count({ where: { accountId: who.id } }), 4);
  // Саҳифаи дуюм бе такрор.
  for (let i = 0; i < 26; i++) await watch(who, await w.reel(author));
  const first = await w.api(who, "GET", "/reels/history");
  const second = await w.api(
    who,
    "GET",
    `/reels/history?cursor=${first.nextCursor}`,
  );
  const all = [...first.items, ...second.items].map(({ reel }) => reel.id);
  assert.deepEqual([all.length, new Set(all).size], [26, 26]);
  assert.equal(second.nextCursor, null);
});
