import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { io } from "socket.io-client";
import { createSession } from "../../src/services/sessions.js";
import { authenticate } from "../../src/middleware/auth.js";
import { startChats } from "../helpers/chats.js";

let w;
let ali;
let vali;
let sami;
let id;
const open = new Set();
before(async () => {
  // API-ро тестҳо бо x-test-user даъват мекунанд, канал сессияи воқеиро месанҷад.
  w = await startChats({
    authenticate: async (headers, deps) =>
      headers["x-test-user"]
        ? { accountId: headers["x-test-user"], sessionId: "test" }
        : authenticate(headers, deps),
    liveGraceMs: 300,
  });
  [ali, vali, sami] = await w.people("ali", "vali", "sami");
  await w.follow(vali, ali);
  id = await w.open(ali, vali);
  await w.ok(vali, "POST", `/conversations/${id}/accept`);
});
after(async () => {
  for (const socket of open) socket.close();
  await w?.s.close();
});

async function connect(accountId) {
  const token = await createSession(w.db, { accountId });
  const socket = io(w.s.base, {
    path: "/api/socket",
    transports: ["websocket"],
    reconnection: false,
    forceNew: true,
    extraHeaders: { cookie: `ig_session=${token}` },
  });
  open.add(socket);
  socket.seen = [];
  socket.onAny((name, payload, ack) => {
    socket.seen.push([name, payload]);
    if (typeof ack === "function") ack(true);
  });
  await once(socket, "connect", { signal: AbortSignal.timeout(5000) });
  await wait(100);
  return socket;
}
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(check, label = "event") {
  const end = Date.now() + 4000;
  while (Date.now() < end) {
    const value = await check();
    if (value) return value;
    await wait(20);
  }
  assert.fail(`${label} did not come`);
}
const got = (socket, name, test = () => true) =>
  until(
    () => socket.seen.find(([n, payload]) => n === name && test(payload))?.[1],
    name,
  );
const names = (socket) => socket.seen.map(([name]) => name);

test("[009-AC13] [009-AC35] a message reaches both people at once and nobody else", async () => {
  const [a, v, v2, s] = [
    await connect(ali),
    await connect(vali),
    await connect(vali),
    await connect(sami),
  ];
  const started = Date.now();
  const sent = await w.send(ali, id, "зинда");
  for (const socket of [a, v, v2]) {
    const { message, conversation } = await got(
      socket,
      "message",
      (payload) => payload.message.id === sent.id,
    );
    assert.equal(message.body, "зинда");
    assert.equal(conversation.id, id);
  }
  assert.ok(Date.now() - started < 2000);
  assert.equal(
    (await got(v, "message")).conversation.unread,
    1,
    "each side has its own number",
  );
  await w.ok(vali, "PUT", `/messages/${sent.id}/reaction`, { emoji: "❤️" });
  assert.equal(
    (await got(a, "message:changed")).message.reactions[0].emoji,
    "❤️",
  );
  await w.ok(ali, "DELETE", `/messages/${sent.id}`);
  await got(v, "message:changed", (payload) => payload.message.unsent);
  s.emit("typing", { conversationId: id });
  s.emit("watch", { conversationId: id });
  v.emit("typing", { conversationId: id });
  await got(a, "typing");
  await w.ok(vali, "POST", `/conversations/${id}/seen`);
  await wait(200);
  assert.deepEqual(names(s), [], "a third person gets no event");
  assert.equal(
    a.seen.filter(([name, p]) => name === "typing" && p.accountId === sami)
      .length,
    0,
  );
  for (const socket of [a, v, v2, s]) socket.close();
});

test("[009-AC11] Delivered comes with the browser, Seen with the open chat, a request gives neither", async () => {
  const a = await connect(ali);
  const sent = await w.send(ali, id, "ҳолат");
  assert.ok((await w.chat(ali, id)).otherDeliveredSeq < sent.seq);
  // Баъди пайвастшавӣ паёмҳои пештара расида ҳисоб мешаванд.
  const v = await connect(vali);
  await got(a, "delivered", (payload) => payload.seq === sent.seq);
  const next = await w.send(ali, id, "дуюм");
  await got(a, "delivered", (payload) => payload.seq === next.seq);
  assert.equal(names(a).includes("seen"), false);
  await w.ok(vali, "POST", `/conversations/${id}/seen`);
  assert.equal((await got(a, "seen")).seq, next.seq);
  assert.equal((await w.chat(ali, id)).otherSeenSeq, next.seq);

  const s = await connect(sami);
  const request = await w.open(ali, sami);
  await w.send(ali, request, "дархост");
  await got(s, "message");
  await w.ok(sami, "POST", `/conversations/${request}/seen`);
  s.emit("typing", { conversationId: request });
  await wait(200);
  for (const name of ["delivered", "seen", "typing"])
    assert.equal(
      a.seen.some(([n, p]) => n === name && p.conversationId === request),
      false,
      name,
    );
  for (const socket of [a, v, s]) socket.close();
});

test("[009-AC4] [009-AC29] typing stops for a restricted person", async () => {
  const [a, v] = [await connect(ali), await connect(vali)];
  v.emit("typing", { conversationId: id });
  assert.equal((await got(a, "typing")).accountId, vali);
  await w.restrict(vali, ali, { restricted: true });
  await wait(1100);
  a.seen.length = 0;
  v.emit("typing", { conversationId: id });
  await wait(300);
  assert.deepEqual(names(a), []);
  await w.restrict(vali, ali, { restricted: false });
  a.close();
  v.close();
});

test("[009-AC30] online and last activity only for those who may see them", async () => {
  const see = async (user, chat) => (await w.chat(user, chat)).presence;
  const [zara, omar] = await w.people("zara", "omar");
  const chat = await w.open(zara, omar);
  await w.send(zara, chat, "Салом");
  const o = await connect(omar);
  assert.equal(await see(zara, chat), null, "omar has not accepted");
  await w.ok(omar, "POST", `/conversations/${chat}/accept`);
  assert.equal((await see(zara, chat)).online, true);
  const z = await connect(zara);
  z.emit("watch", { conversationId: chat });
  await got(z, "presence", (payload) => payload.presence?.online);
  z.seen.length = 0;
  o.close();
  await got(z, "presence");
  // 1 дақиқаи аввал Online мемонад, баъд вақти охирин.
  assert.equal((await see(zara, chat)).online, true);
  await w.account(omar, { lastActiveAt: new Date(Date.now() - 61_000) });
  const later = await see(zara, chat);
  assert.equal(later.online, false);
  assert.ok(later.lastActiveAt);
  for (const flag of ["restricted", "blocked"]) {
    await w.restrict(omar, zara, { [flag]: true });
    assert.equal(await see(zara, chat), null, flag);
    await w.restrict(omar, zara, { [flag]: false });
  }
  z.close();
});

test("[009-AC31] [005-AC33] Active Status off hides both sides from each other", async () => {
  const [zara, omar] = await w.people("zara", "omar");
  const chat = await w.open(zara, omar);
  await w.send(zara, chat, "Салом");
  await w.ok(omar, "POST", `/conversations/${chat}/accept`);
  const [z, o] = [await connect(zara), await connect(omar)];
  z.emit("watch", { conversationId: chat });
  await got(z, "presence", (payload) => payload.presence?.online);
  const save = (activeStatus) =>
    w.ok(omar, "PATCH", "/settings", { activeStatus });
  assert.equal((await save(false)).activeStatus, false);
  await got(z, "presence", (payload) => payload.presence === null);
  for (const user of [zara, omar])
    assert.equal((await w.chat(user, chat)).presence, null);
  await save(true);
  assert.equal((await w.chat(omar, chat)).presence.online, true);
  assert.equal(
    await w.status(omar, "PATCH", "/settings", { activeStatus: "yes" }),
    400,
  );
  z.close();
  o.close();
});

test("[009-AC34] no notification for the chat that is on the screen now", async () => {
  const count = () =>
    w.db.notification.count({
      where: { recipientId: vali, kind: "MESSAGE", readAt: null },
    });
  await w.ok(vali, "POST", `/conversations/${id}/seen`);
  assert.equal(await count(), 0);
  const v = await connect(vali);
  v.emit("watch", { conversationId: id });
  await wait(200);
  await w.send(ali, id, "дар экран");
  assert.equal(await count(), 0);
  v.emit("watch", {});
  await wait(100);
  await w.send(ali, id, "саҳифаи дигар");
  assert.equal(await count(), 1);
  v.close();
});
