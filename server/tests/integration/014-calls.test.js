import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { io } from "socket.io-client";
import { authenticate } from "../../src/middleware/auth.js";
import { createSession } from "../../src/services/sessions.js";
import { startChats } from "../helpers/chats.js";

const RING = 700;
const GRACE = 500;
let w;
const sockets = new Set();
before(async () => {
  w = await startChats({
    authenticate: async (headers, deps) =>
      headers["x-test-user"]
        ? { accountId: headers["x-test-user"], sessionId: "test" }
        : authenticate(headers, deps),
    callRingMs: RING,
    callGraceMs: GRACE,
  });
});
after(async () => {
  for (const socket of sockets) socket.close();
  await w?.s.close();
});

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function connect(accountId) {
  const token = await createSession(w.db, { accountId });
  const socket = io(w.s.base, {
    path: "/api/socket",
    transports: ["websocket"],
    reconnection: false,
    forceNew: true,
    extraHeaders: { cookie: `ig_session=${token}` },
  });
  sockets.add(socket);
  socket.seen = [];
  socket.onAny((name, payload, ack) => {
    socket.seen.push([name, payload]);
    if (typeof ack === "function") ack(true);
  });
  await once(socket, "connect", { signal: AbortSignal.timeout(5000) });
  await wait(100);
  return socket;
}
const events = (socket, name) =>
  socket.seen.filter(([event]) => event === name).map(([, data]) => data);
async function got(socket, name, count = 1) {
  const end = Date.now() + 4000;
  while (Date.now() < end) {
    const list = events(socket, name);
    if (list.length >= count) return list.at(-1);
    await wait(20);
  }
  assert.fail(`${name} did not come`);
}
const ask = (socket, name, body) =>
  socket.timeout(3000).emitWithAck(name, body);

// Ду нафар бо чати қабулшуда, ҳар кадом бо як равзана.
async function pair() {
  const [a, b] = await w.people("a", "b");
  await w.follow(a, b);
  await w.follow(b, a);
  const id = await w.open(a, b);
  await w.send(a, id, "салом");
  await w.send(b, id, "салом");
  return { a, b, id, one: await connect(a), two: await connect(b) };
}
const start = (socket, conversationId, video = false) =>
  ask(socket, "call:start", { conversationId, video });
const lines = async (user, id) =>
  (await w.chat(user, id)).messages
    .filter((row) => row.event?.kind === "call")
    .map((row) => row.event);
async function line(user, id) {
  const end = Date.now() + 4000;
  while (Date.now() < end) {
    const found = await lines(user, id);
    if (found.length) return found.at(-1);
    await wait(30);
  }
  assert.fail("the call left no line");
}

test("[014-AC12] [014-AC13] ring, accept, signals only between the two, end with the time in the chat", async () => {
  const { a, b, id, one, two } = await pair();
  const [stranger] = await w.people("stranger");
  const third = await connect(stranger);
  const { callId } = await start(one, id, true);
  assert.deepEqual(
    [(await got(two, "call:ringing")).video, two.seen.at(-1)[1].from.id],
    [true, a],
  );
  // То қабул сигнал намегузарад.
  one.emit("call:signal", { callId, data: { early: true } });
  assert.equal((await ask(two, "call:accept", { callId })).callId, callId);
  await got(one, "call:accepted");
  one.emit("call:signal", { callId, data: { n: 1 } });
  two.emit("call:signal", { callId, data: { n: 2 } });
  third.emit("call:signal", { callId, data: { n: 3 } });
  assert.deepEqual((await got(two, "call:signal")).data, { n: 1 });
  assert.deepEqual((await got(one, "call:signal")).data, { n: 2 });
  await wait(100);
  assert.equal(events(two, "call:signal").length, 1);
  assert.equal(third.seen.length, 0);
  await ask(one, "call:end", { callId });
  assert.equal((await got(two, "call:ended")).reason, "ended");
  const row = await line(b, id);
  assert.deepEqual([row.status, row.video], ["ENDED", true]);
  assert.ok(row.durationMs >= 0);
});

test("[014-AC12] no call in a group, a request or after a block", async () => {
  const { a, b, id, one } = await pair();
  const [c, stranger] = await w.people("c", "stranger");
  await w.follow(c, a);
  const group = await w.ok(a, "POST", "/groups", { accountIds: [b, c] });
  assert.deepEqual(await start(one, group.id), { error: "UNAVAILABLE" });
  const request = await w.open(a, stranger);
  await w.send(a, request, "дархост");
  assert.deepEqual(await start(one, request), { error: "UNAVAILABLE" });
  await w.block(b, a);
  assert.deepEqual(await start(one, id), { error: "UNAVAILABLE" });
  assert.deepEqual(await start(one, "нест"), { error: "UNAVAILABLE" });
  assert.deepEqual(await start(one, 5), { error: "INVALID" });
});

test("[014-AC14] no answer in time: the call ends and a missed line with a notification stays", async () => {
  const { b, id, one, two } = await pair();
  await start(one, id);
  assert.equal((await got(one, "call:ended")).reason, "missed");
  assert.equal((await got(two, "call:ended")).reason, "missed");
  assert.equal((await line(b, id)).status, "MISSED");
  const { notifications } = await w.ok(b, "GET", "/notifications");
  assert.ok(notifications.some((row) => row.conversationId === id));
});

test("[014-AC14] a declined call has its line and does not make the chat unread", async () => {
  const { a, b, id, one, two } = await pair();
  await w.ok(b, "POST", `/conversations/${id}/seen`);
  const { callId } = await start(one, id);
  await got(two, "call:ringing");
  await ask(two, "call:end", { callId });
  assert.equal((await got(one, "call:ended")).reason, "declined");
  assert.equal((await line(a, id)).status, "DECLINED");
  assert.equal(await w.unread(b), 0);
});

test("[014-AC15] the friend is in another call: busy", async () => {
  const { a, b, id, one, two } = await pair();
  const [c] = await w.people("c");
  await w.follow(c, b);
  await w.follow(b, c);
  const other = await w.open(c, b);
  await w.send(c, other, "ман");
  await w.send(b, other, "ман");
  const three = await connect(c);
  const { callId } = await start(one, id);
  await got(two, "call:ringing");
  await ask(two, "call:accept", { callId });
  assert.deepEqual(await start(three, other), { error: "BUSY" });
  assert.deepEqual(await start(one, id), { error: "ALREADY_IN_CALL" });
  assert.equal((await line(b, other)).status, "MISSED");
  await ask(one, "call:end", { callId });
  await line(a, id);
  assert.ok((await start(three, other)).callId, "free again");
});

test("[014-AC18] a lost connection comes back with the key, otherwise the call ends", async () => {
  const { a, id, one, two } = await pair();
  const { callId, key } = await start(one, id);
  await got(two, "call:ringing");
  await ask(two, "call:accept", { callId });
  one.close();
  const again = await connect(a);
  assert.deepEqual(await ask(again, "call:resume", { callId, key: "бегона" }), {
    error: "GONE",
  });
  assert.deepEqual(await ask(again, "call:resume", { callId, key }), {
    callId,
    active: true,
  });
  await got(two, "call:resumed");
  await wait(GRACE + 200);
  assert.equal(events(two, "call:ended").length, 0, "the call goes on");
  again.close();
  assert.equal((await got(two, "call:ended")).reason, "lost");
});

test("[014-AC19] accept or decline in one window closes the others", async () => {
  const { b, id, one, two } = await pair();
  const second = await connect(b);
  const first = await start(one, id);
  await got(second, "call:ringing");
  await ask(two, "call:accept", { callId: first.callId });
  assert.equal((await got(second, "call:ended")).reason, "elsewhere");
  assert.equal(events(two, "call:ended").length, 0);
  assert.deepEqual(await ask(second, "call:accept", first), { error: "GONE" });
  await ask(two, "call:end", { callId: first.callId });
  await got(second, "call:ended", 2);
  await start(one, id);
  const { callId } = await got(second, "call:ringing", 2);
  await ask(second, "call:end", { callId });
  assert.equal((await got(two, "call:ended", 2)).reason, "declined");
});

test("[014-AC12] a page opened while ringing also shows the call", async () => {
  const { b, id, one } = await pair();
  const { callId } = await start(one, id);
  const late = await connect(b);
  assert.equal((await got(late, "call:ringing")).callId, callId);
});
