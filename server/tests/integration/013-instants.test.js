import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { access } from "node:fs/promises";
import { removeOldInstants } from "../../src/services/instant.js";
import { startChats } from "../helpers/chats.js";
import { makeImage } from "../helpers/env.js";

const DAY = 24 * 60 * 60_000;
let shift = 0;
let w;
before(async () => {
  w = await startChats({ now: () => new Date(Date.now() + shift) });
});
after(() => w?.s.close());

const key = () => ({ "idempotency-key": crypto.randomUUID() });
async function circle() {
  const [me, friend, close, fan] = await w.people(
    "me",
    "friend",
    "close",
    "fan",
  );
  for (const other of [friend, close]) {
    await w.follow(me, other);
    await w.follow(other, me);
  }
  await w.follow(fan, me);
  await w.close(me, close);
  return { me, friend, close, fan };
}
// Бе рӯйхат: ҳамаи дӯстон.
async function send(user, data = {}) {
  const { friends } = await w.ok(user, "GET", "/instants/people");
  const media = await w.media(user, { kind: "instant" });
  const answer = await w.call(
    user,
    "POST",
    "/instants",
    { mediaId: media.id, friends: friends.map((row) => row.id), ...data },
    key(),
  );
  return { ...answer, id: answer.body.id, mediaId: media.id };
}
const open = (user, id) =>
  fetch(`${w.s.base}/api/instants/${id}/open`, {
    method: "POST",
    headers: { "x-test-user": user },
  });
const waiting = async (user) =>
  (await w.ok(user, "GET", "/instants")).instants.map((row) => row.id);

test("[013-AC15] only a picture of the kind instant, caption up to 60", async () => {
  const { me } = await circle();
  const file = await w.s.upload(
    me,
    "instant",
    "image/jpeg",
    await makeImage(300, 400),
  );
  assert.equal(file.status, 202);
  const bad = await w.media(me, { kind: "post-image" });
  assert.equal((await send(me, { mediaId: bad.id })).status, 400);
  assert.equal((await send(me, { caption: "а".repeat(61) })).status, 400);
  assert.equal((await send(me, { friends: "all" })).status, 400);
  assert.equal((await send(me, { caption: "а".repeat(60) })).status, 201);
  const [lonely] = await w.people("lonely");
  const none = await send(lonely);
  assert.deepEqual([none.status, none.body.code], [409, "NO_RECIPIENTS"]);
});

test("[013-AC17] opened once, also when two windows open it together, and never by the direct link", async () => {
  const { me, friend, fan } = await circle();
  const { id, mediaId, body } = await send(me, { caption: "Салом 👋" });
  assert.equal(body.sentTo, 2);
  const list = await w.ok(friend, "GET", "/instants");
  assert.deepEqual(Object.keys(list.instants[0]).sort(), [
    "author",
    "createdAt",
    "id",
  ]);
  assert.equal(await w.status(friend, "GET", `/media/${mediaId}`), 403);
  assert.equal((await open(fan, id)).status, 403);
  const answers = await Promise.all([open(friend, id), open(friend, id)]);
  assert.deepEqual(answers.map((res) => res.status).sort(), [200, 403]);
  const shown = answers.find((res) => res.status === 200);
  assert.match(shown.headers.get("cache-control"), /no-store/);
  assert.equal(
    decodeURIComponent(shown.headers.get("x-instant-caption")),
    "Салом 👋",
  );
  assert.equal(await shown.text(), "jpg");
  assert.deepEqual(await waiting(friend), []);
  assert.equal((await open(friend, id)).status, 403);
  assert.equal(await w.status(friend, "GET", `/media/${mediaId}`), 403);
});

test("[013-AC17] after 24 hours an unopened Instant is closed", async () => {
  const { me, friend } = await circle();
  const { id } = await send(me);
  shift += DAY + 1000;
  assert.deepEqual(await waiting(friend), []);
  assert.equal((await open(friend, id)).status, 403);
});

test("[013-AC18] undo takes it back only from those who have not seen it", async () => {
  const { me, friend, close } = await circle();
  const { id } = await send(me);
  assert.equal((await open(friend, id)).status, 200);
  assert.equal(await w.status(friend, "POST", `/instants/${id}/undo`, {}), 403);
  assert.equal((await w.ok(me, "POST", `/instants/${id}/undo`, {})).undone, 1);
  assert.equal((await open(close, id)).status, 403);
  const [own] = (await w.ok(me, "GET", "/instants/archive")).instants;
  assert.deepEqual([own.id, own.sentTo, own.openedBy], [id, 1, 1]);
});

test("[013-AC19] the right is checked again on opening", async () => {
  const { me, friend, close } = await circle();
  const first = await send(me);
  await w.block(me, friend);
  assert.deepEqual(await waiting(friend), []);
  assert.equal((await open(friend, first.id)).status, 403);
  const second = await send(me, { friends: [], close: [close, friend] });
  assert.equal(second.body.sentTo, 1);
  await w.db.closeFriend.deleteMany({ where: { ownerId: me } });
  assert.equal((await open(close, second.id)).status, 403);
  assert.equal((await open(close, first.id)).status, 200);
  const third = await send(me);
  await w.db.follow.deleteMany({
    where: { followerId: close, followingId: me },
  });
  assert.equal((await open(close, third.id)).status, 403);
});

test("[013-AC20] an answer is a normal Direct message, only after opening", async () => {
  const { me, friend } = await circle();
  const { id } = await send(me);
  const reply = () =>
    w.call(friend, "POST", `/instants/${id}/reply`, {
      body: "🔥",
      clientMessageId: "one",
    });
  assert.equal((await reply()).status, 403);
  await (await open(friend, id)).arrayBuffer();
  await reply();
  assert.ok((await reply()).status < 300);
  const chat = await w.open(me, friend);
  assert.deepEqual(await w.texts(me, chat), ["🔥"]);
  // Реаксия дар бойгонии соҳиб низ намоён аст, матни оддӣ не.
  await w.call(friend, "POST", `/instants/${id}/reply`, {
    body: "салом",
    clientMessageId: "two",
  });
  const [own] = (await w.ok(me, "GET", "/instants/archive")).instants;
  assert.deepEqual(own.reactions, { emoji: "🔥", count: 1 });
  const { recipients } = await w.ok(me, "GET", `/instants/${id}/recipients`);
  assert.equal(
    recipients.find((row) => row.account.id === friend).reaction,
    "🔥",
  );
});

test("[013-AC21] the owner keeps it for a year and deletes it with the file", async () => {
  const { me, friend } = await circle();
  const first = await send(me, { caption: "якум" });
  const second = await send(me);
  assert.deepEqual(
    (await w.ok(friend, "GET", "/instants/archive")).instants,
    [],
  );
  assert.equal(
    await w.status(me, "GET", `/instants/archive?cursor=${"x"}`),
    400,
  );
  const { objectKey } = await w.db.media.findUniqueOrThrow({
    where: { id: first.mediaId },
  });
  assert.equal(await w.status(friend, "DELETE", `/instants/${first.id}`), 403);
  await w.ok(me, "DELETE", `/instants/${first.id}`);
  assert.equal(await w.db.media.count({ where: { id: first.mediaId } }), 0);
  await new Promise((resolve) => setTimeout(resolve, 200));
  await assert.rejects(access(`${w.s.root}/${objectKey}`));
  shift += 366 * DAY;
  assert.deepEqual((await w.ok(me, "GET", "/instants/archive")).instants, []);
  const keys = await removeOldInstants(w.db, Date.now() + shift);
  assert.ok(keys.length >= 1);
  assert.equal(await w.db.instant.count({ where: { id: second.id } }), 0);
});

test("[013-AC15] only the chosen people get it, strangers are left out", async () => {
  const { me, friend, close, fan } = await circle();
  const people = await w.ok(me, "GET", "/instants/people");
  assert.deepEqual(
    [people.friends, people.close].map((list) =>
      list.map((row) => row.id).sort(),
    ),
    [[close, friend], [close]].map((list) => list.sort()),
  );
  const { id, body } = await send(me, { friends: [friend, fan], close: [] });
  assert.equal(body.sentTo, 1);
  assert.deepEqual(await waiting(friend), [id]);
  assert.deepEqual(await waiting(close), []);
});

test("[013-AC21] the owner sees who opened it, a screenshot attempt tells them once", async () => {
  const { me, friend, close, fan } = await circle();
  const { id } = await send(me);
  const report = (user) =>
    w.status(user, "POST", `/instants/${id}/screenshot`, {});
  assert.equal(await report(friend), 403);
  await (await open(friend, id)).arrayBuffer();
  assert.equal(await report(friend), 200);
  assert.equal(await report(friend), 200);
  const { notifications } = await w.ok(me, "GET", "/notifications");
  assert.deepEqual(
    notifications
      .filter((row) => row.kind === "INSTANT_SCREENSHOT")
      .map((row) => row.actor.id),
    [friend],
  );
  const statuses = async () =>
    Object.fromEntries(
      (await w.ok(me, "GET", `/instants/${id}/recipients`)).recipients.map(
        (row) => [row.account.id, [row.status, row.screenshot]],
      ),
    );
  assert.deepEqual(await statuses(), {
    [friend]: ["OPENED", true],
    [close]: ["SENT", false],
  });
  await w.ok(me, "POST", `/instants/${id}/undo`, {});
  assert.deepEqual((await statuses())[close], ["REMOVED", false]);
  assert.equal(await w.status(fan, "GET", `/instants/${id}/recipients`), 403);
});

test("[013-AC21] a collage of own Instants stays only in the archive", async () => {
  const { me, friend } = await circle();
  const [one, two] = [await send(me), await send(me)];
  const media = await w.media(me, { kind: "instant" });
  const make = (user, ids, mediaId = media.id) =>
    w.call(user, "POST", "/instants/collage", { mediaId, ids }, key());
  assert.equal((await make(me, [one.id])).status, 400);
  const foreign = await w.media(friend, { kind: "instant" });
  assert.equal((await make(friend, [one.id, two.id], foreign.id)).status, 403);
  const made = await make(me, [one.id, two.id]);
  assert.equal(made.status, 201);
  const [first] = (await w.ok(me, "GET", "/instants/archive")).instants;
  assert.deepEqual(
    [first.id, first.collage, first.sentTo],
    [made.body.id, true, 0],
  );
  assert.equal((await waiting(friend)).includes(made.body.id), false);
});

test("[023-AC3] an instant for a personal list reaches only its members", async () => {
  const { me, friend, close, fan } = await circle();
  const { id: listId } = await w.ok(me, "POST", "/people-lists", {
    name: "Оила",
  });
  const only = { friends: [], listId };
  assert.equal((await send(me, only)).body.error.code, "LIST_EMPTY");
  await w.ok(me, "PUT", `/people-lists/${listId}/members/${friend}`);
  const { id, body } = await send(me, only);
  assert.equal(body.sentTo, 1);
  assert.deepEqual(await waiting(friend), [id]);
  assert.deepEqual(await waiting(close), []);
  assert.equal((await open(fan, id)).status, 403);
  // Аз рӯйхат баромад: Instant дигар кушода намешавад.
  await w.ok(me, "DELETE", `/people-lists/${listId}/members/${friend}`);
  assert.deepEqual(await waiting(friend), []);
  assert.equal((await open(friend, id)).status, 403);
  assert.equal((await send(friend, only)).status, 403);
});
