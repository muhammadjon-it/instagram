import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { startStories } from "../helpers/stories.js";
import { endAds } from "../../src/services/ads.js";

let w;
before(async () => {
  w = await startStories();
});
after(() => w?.s.close());

const adult = { birthDate: new Date("2000-01-01") };
async function shop(...names) {
  const [owner, ...others] = await w.people("shop", ...names);
  await w.account(owner, { accountType: "BUSINESS", ...adult });
  for (const id of others) await w.account(id, adult);
  const post = await w.post(owner);
  return { owner, others, post };
}
const input = (postId, extra) => ({
  postId,
  goal: "PROFILE",
  topics: [],
  days: 7,
  budget: 100,
  ...extra,
});
const start = (owner, postId, extra) =>
  w.ok(owner, "POST", "/ads", input(postId, extra));
const mine = (owner) => w.ok(owner, "GET", "/ads");
const next = async (user) =>
  (await w.ok(user, "GET", "/ads/next")).ads.map((ad) => ad.id);
const view = async (user, id) =>
  (await w.ok(user, "POST", `/ads/${id}/view`, {})).counted;

test("[032-AC1] a business gets 1000 points once a month and cannot spend more", async () => {
  const { owner, others, post } = await shop("person");
  assert.equal((await mine(owner)).balance, 1000);
  assert.equal((await mine(owner)).balance, 1000);
  assert.equal(await w.status(others[0], "GET", "/ads"), 403);
  assert.equal((await start(owner, post.id)).balance, 900);
  const second = await w.post(owner);
  assert.deepEqual(
    await w.code(owner, "POST", "/ads", input(second.id, { budget: 950 })),
    [409, "NOT_ENOUGH_POINTS"],
  );
});

test("[032-AC2] only the own published post is promoted, one ad at a time", async () => {
  const { owner, others, post } = await shop("rival");
  await w.account(others[0], { accountType: "BUSINESS" });
  assert.equal(await w.status(others[0], "POST", "/ads", input(post.id)), 403);
  await start(owner, post.id);
  assert.deepEqual(await w.code(owner, "POST", "/ads", input(post.id)), [
    409,
    "AD_EXISTS",
  ]);
});

test("[032-AC3] [032-AC4] one view costs one point, three a day, never for a minor or a blocked person", async () => {
  const { owner, others, post } = await shop("reader", "minor", "blocked");
  const [reader, minor, blocked] = others;
  await w.account(minor, { birthDate: new Date("2015-01-01") });
  await w.block(owner, blocked);
  const [{ id }] = (await start(owner, post.id)).ads;
  assert.ok((await next(reader)).includes(id));
  assert.equal((await next(minor)).includes(id), false);
  assert.equal((await next(blocked)).includes(id), false);
  const counted = [];
  for (let i = 0; i < 4; i += 1) counted.push(await view(reader, id));
  assert.deepEqual(counted, [true, true, true, false]);
  assert.equal(await view(minor, id), false);
  assert.equal((await mine(owner)).ads[0].spent, 3);
});

test("[032-AC5] pause, resume and stop, the unspent points come back at once", async () => {
  const { owner, others, post } = await shop("viewer");
  const [{ id }] = (await start(owner, post.id)).ads;
  const set = (state) => w.ok(owner, "PATCH", `/ads/${id}`, { state });
  await set("PAUSED");
  assert.equal((await next(others[0])).includes(id), false);
  await set("ACTIVE");
  await view(others[0], id);
  assert.equal((await set("ENDED")).balance, 999);
  assert.deepEqual(
    await w.code(owner, "PATCH", `/ads/${id}`, { state: "ACTIVE" }),
    [409, "AD_ENDED"],
  );
});

test("[032-AC6] the ad stops by itself after archiving, the end date or a personal account", async () => {
  const changes = [
    ({ post }) =>
      w.db.post.update({ where: { id: post.id }, data: { state: "ARCHIVED" } }),
    ({ id }) =>
      w.db.ad.update({ where: { id }, data: { endsAt: new Date(0) } }),
    ({ owner }) => w.account(owner, { accountType: "PERSONAL" }),
  ];
  for (const change of changes) {
    const { owner, post } = await shop();
    const [{ id }] = (await start(owner, post.id)).ads;
    await change({ owner, post, id });
    await endAds(w.db);
    assert.equal((await w.db.ad.findUnique({ where: { id } })).state, "ENDED");
    const { _sum } = await w.db.pointEntry.aggregate({
      where: { accountId: owner },
      _sum: { amount: true },
    });
    assert.equal(_sum.amount, 1000);
  }
});
