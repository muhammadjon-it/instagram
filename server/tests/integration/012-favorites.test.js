import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { startReels } from "../helpers/reels.js";

let w;
before(async () => {
  w = await startReels();
});
after(() => w?.close());

let n = 0;
const person = (visibility) => w.person(`fav${++n}`, visibility);
const names = async (who, list = "members") =>
  (await w.all(who, `/favorites?list=${list}`, "accounts")).map(
    (row) => row.username,
  );
const feed = async (who) =>
  (await w.all(who, "/feed?variant=favorites", "posts")).map(({ id }) => id);

test("[012-AC10] only an accepted follow can be a favorite, nobody is told", async () => {
  const [me, open, closed, stranger] = [
    await person(),
    await person(),
    await person("PRIVATE"),
    await person(),
  ];
  await w.follow(me, open);
  await w.follow(me, closed, "PENDING");
  assert.deepEqual(await names(me, "suggested"), [open.username]);
  await w.api(me, "PUT", `/favorites/${open.id}`);
  await w.api(me, "PUT", `/favorites/${open.id}`);
  for (const other of [closed, stranger, me])
    assert.equal(await w.status(me, "PUT", `/favorites/${other.id}`), 404);
  assert.deepEqual(await names(me), [open.username]);
  assert.deepEqual(await names(me, "suggested"), []);
  assert.deepEqual(await names(open), [], "the list is only for its owner");
  assert.equal(
    await w.db.notification.count({ where: { recipientId: open.id } }),
    0,
  );
  await w.api(me, "DELETE", `/favorites/${open.id}`);
  assert.deepEqual(await names(me), []);
  assert.equal(await w.status(me, "GET", "/favorites?list=x"), 400);
});

test("[012-AC11] the feed has only posts of favorites, newest first, also seen ones", async () => {
  const [me, a, b] = [await person(), await person(), await person("PRIVATE")];
  for (const other of [a, b]) await w.follow(me, other);
  const [one, two] = [await w.post(a), await w.post(b)];
  await w.api(me, "PUT", `/favorites/${b.id}`);
  assert.deepEqual(await feed(me), [two.id]);
  await w.api(me, "PUT", `/favorites/${a.id}`);
  await w.api(me, "POST", `/posts/${two.id}/views`, {}, 201);
  assert.deepEqual(await feed(me), [two.id, one.id]);
});

test("[012-AC12] unfollow, removing a follower and Block take the favorite away for good", async () => {
  const ends = {
    unfollow: (me, other) => w.api(me, "DELETE", `/follows/${other.id}`),
    "removed by the other": (me, other) =>
      w.api(other, "DELETE", `/follows/followers/${me.id}`),
    "I block": (me, other) =>
      w.api(me, "PATCH", `/profiles/${other.id}/restriction`, {
        blocked: true,
      }),
    "they block": (me, other) =>
      w.api(other, "PATCH", `/profiles/${me.id}/restriction`, {
        blocked: true,
      }),
  };
  for (const [name, end] of Object.entries(ends)) {
    const [me, other, kept] = [await person(), await person(), await person()];
    for (const who of [other, kept]) {
      await w.api(me, "POST", "/follows", { followingId: who.id });
      await w.api(me, "PUT", `/favorites/${who.id}`);
    }
    await end(me, other);
    assert.deepEqual(await names(me), [kept.username], name);
    await w.db.restriction.deleteMany();
    await w.api(me, "POST", "/follows", { followingId: other.id });
    assert.deepEqual(await names(me), [kept.username], `${name}: not back`);
  }
});
