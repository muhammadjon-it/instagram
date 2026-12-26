import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { startChats } from "../helpers/chats.js";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
let shift = 0; // соати сохта: чанд миллисония пеш рафтааст
let asked = [];
let stub;
let w;
before(async () => {
  // Хидмати тарҷумаи сохта: ба MyMemory-и воқеӣ чизе намеравад.
  stub = createServer((req, res) => {
    const url = new URL(req.url, "http://stub");
    asked.push(url);
    const text = url.searchParams.get("q");
    res.end(
      JSON.stringify(
        text.includes("хато")
          ? { responseStatus: 429, responseData: { translatedText: "LIMIT" } }
          : { responseStatus: 200, responseData: { translatedText: "Hello" } },
      ),
    );
  }).listen(0);
  process.env.TRANSLATE_URL = `http://127.0.0.1:${stub.address().port}/get`;
  w = await startChats({ now: () => new Date(Date.now() + shift) });
});
after(async () => {
  stub?.close();
  await w?.s.close();
});

// Ду дӯст бо чати қабулшуда ва як паём.
async function friends(...names) {
  const people = await w.people(...names);
  const [first, second] = people;
  await w.follow(first, second);
  await w.follow(second, first);
  const id = await w.open(first, second);
  await w.send(second, id, "салом");
  return { people, first, second, id };
}
const set = (user, id, data) =>
  w.ok(user, "PATCH", `/conversations/${id}`, data);
const setCode = (user, id, data) =>
  w.code(user, "PATCH", `/conversations/${id}`, data);
const at = (ms) => new Date(Date.now() + shift + ms).toISOString();
const plan = (user, id, body, ms) =>
  w.ok(user, "POST", `/conversations/${id}/scheduled`, {
    body,
    sendAt: at(ms),
  });
const waiting = async (user, id) =>
  (await w.ok(user, "GET", `/conversations/${id}/scheduled`)).scheduled;

test("[013-AC1] three chats are pinned on top, the fourth is refused, two at once do not pass the limit", async () => {
  const [me, ...others] = await w.people("me", "a", "b", "c", "d", "e");
  const ids = [];
  for (const other of others) {
    await w.follow(me, other);
    const id = await w.open(me, other);
    await w.send(me, id, "x");
    ids.push(id);
  }
  await set(me, ids[0], { pinned: true });
  await set(me, ids[1], { pinned: true });
  const last = await Promise.all(
    [ids[2], ids[3]].map((id) => setCode(me, id, { pinned: true })),
  );
  assert.deepEqual(last.map(([status]) => status).sort(), [200, 409]);
  assert.ok(last.some(([, code]) => code === "CHAT_PIN_LIMIT"));
  const { conversations } = await w.list(me);
  assert.deepEqual(
    conversations.map((chat) => chat.pinned),
    [true, true, true, false, false],
  );
  await set(me, ids[0], { pinned: false });
  await set(me, ids[4], { pinned: true });
});

test("[013-AC2] mute stops only the notification and ends by itself", async () => {
  const { first, second, id } = await friends("me", "friend");
  const notes = async () =>
    (await w.ok(first, "GET", "/notifications")).notifications.filter(
      (row) => row.kind === "MESSAGE" && !row.read,
    ).length;
  await w.ok(first, "POST", `/conversations/${id}/seen`);
  const muted = await set(first, id, { mute: "15m" });
  assert.ok(muted.mutedUntil);
  await w.send(second, id, "хомӯш");
  assert.equal(await notes(), 0);
  assert.equal(await w.unread(first), 1, "the number still rises");
  shift += 16 * MINUTE;
  assert.equal((await w.chat(first, id)).mutedUntil, null);
  await w.send(second, id, "баъд аз муҳлат");
  assert.equal(await notes(), 1);
  assert.match(
    (await set(first, id, { mute: "forever" })).mutedUntil,
    /^9999-/,
  );
  assert.equal((await set(first, id, { mute: null })).mutedUntil, null);
  assert.deepEqual(await setCode(first, id, { mute: "2h" }), [
    400,
    "VALIDATION_FAILED",
  ]);
});

test("[013-AC3] an archived chat leaves the list and the menu number, a new message does not bring it back", async () => {
  const { first, second, id } = await friends("me", "friend");
  await set(first, id, { pinned: true });
  const chat = await set(first, id, { archived: true });
  assert.deepEqual([chat.archived, chat.pinned], [true, false]);
  await w.send(second, id, "нав");
  assert.deepEqual(await w.ids(first), []);
  assert.deepEqual(await w.ids(first, "archived"), [id]);
  assert.equal((await w.list(first)).archivedCount, 1);
  assert.equal(await w.unread(first), 0);
  assert.deepEqual(await w.texts(first, id), ["салом", "нав"]);
  assert.equal((await setCode(first, id, { pinned: true }))[0], 400);
  await set(first, id, { archived: false });
  assert.deepEqual(await w.ids(first), [id]);
});

test("[013-AC4] [013-AC5] theme, pin, mute and archive are only for me and only for this chat", async () => {
  const { first, second, id } = await friends("me", "friend");
  const before = await w.chat(second, id);
  await set(first, id, { theme: "DARK", mute: "1h", pinned: true });
  assert.equal((await w.chat(first, id)).theme, "DARK");
  const pick = ({ theme, mutedUntil, pinned, archived }) => ({
    theme,
    mutedUntil,
    pinned,
    archived,
  });
  assert.deepEqual(pick(await w.chat(second, id)), pick(before));
  assert.equal((await setCode(first, id, { theme: "PINK" }))[0], 400);
  const [stranger] = await w.people("stranger");
  assert.equal((await setCode(stranger, id, { pinned: true }))[0], 403);
});

test("[013-AC6] from 1 minute to 29 days, seen only by the sender", async () => {
  const { first, second, id } = await friends("me", "friend");
  const row = await plan(first, id, "пагоҳ", DAY);
  assert.deepEqual(
    (await waiting(first, id)).map((item) => item.id),
    [row.id],
  );
  assert.deepEqual(await waiting(second, id), []);
  assert.deepEqual(await w.texts(second, id), ["салом"]);
  for (const ms of [-MINUTE, 10_000, 30 * DAY])
    assert.equal(
      (
        await w.code(first, "POST", `/conversations/${id}/scheduled`, {
          body: "x",
          sendAt: at(ms),
        })
      )[0],
      400,
      String(ms),
    );
  for (const [method, path] of [
    ["PATCH", ""],
    ["DELETE", ""],
    ["POST", "/send"],
  ])
    assert.equal(
      (
        await w.code(second, method, `/scheduled/${row.id}${path}`, {
          body: "дуздӣ",
        })
      )[0],
      403,
    );
});

test("[013-AC7] [013-AC9] edit text and time, send now, delete", async () => {
  const { first, second, id } = await friends("me", "friend");
  const row = await plan(first, id, "як", HOUR);
  const sendAt = at(2 * HOUR);
  const edited = await w.ok(first, "PATCH", `/scheduled/${row.id}`, {
    body: "ду",
    sendAt,
  });
  assert.deepEqual([edited.body, edited.sendAt], ["ду", sendAt]);
  // Лаҳза бо UTC аст: ивази минтақаи Settings онро намеҷунбонад.
  await w.ok(first, "PATCH", "/settings", { timeZone: "Asia/Tokyo" });
  assert.equal((await waiting(first, id))[0].sendAt, sendAt);
  await w.ok(first, "POST", `/scheduled/${row.id}/send`, {});
  assert.deepEqual(await w.texts(second, id), ["салом", "ду"]);
  assert.deepEqual(await waiting(first, id), []);
  const other = await plan(first, id, "нест мешавад", HOUR);
  await w.ok(first, "DELETE", `/scheduled/${other.id}`);
  assert.deepEqual(await waiting(first, id), []);
});

test("[013-AC8] sent once at its time, also after the server was off", async () => {
  const { first, second, id } = await friends("me", "friend");
  await plan(first, id, "ба вақт", HOUR);
  await w.s.scheduler.run();
  assert.deepEqual(await w.texts(second, id), ["салом"]);
  // Сервер 5 соат «хомӯш» буд, баъд якчанд давр ҳамзамон.
  shift += 5 * HOUR;
  await Promise.all([w.s.scheduler.run(), w.s.scheduler.run()]);
  await w.s.scheduler.run();
  assert.deepEqual(await w.texts(second, id), ["салом", "ба вақт"]);
  assert.deepEqual(await waiting(first, id), []);
});

test("[013-AC10] a block before the time gives Failed without a reason, a new time puts it back", async () => {
  const { first, second, id } = await friends("me", "friend");
  await plan(first, id, "намеравад", HOUR);
  await w.block(second, first);
  shift += 2 * HOUR;
  await w.s.scheduler.run();
  const [row] = await waiting(first, id);
  assert.equal(row.state, "FAILED");
  assert.deepEqual(
    Object.keys(row).sort(),
    ["body", "conversationId", "id", "sendAt", "state"],
    "no reason is given",
  );
  await w.block(second, first, false);
  const again = await w.ok(first, "PATCH", `/scheduled/${row.id}`, {
    sendAt: at(HOUR),
  });
  assert.equal(again.state, "WAITING");
  shift += 2 * HOUR;
  await w.s.scheduler.run();
  assert.deepEqual(await w.texts(second, id), ["салом", "намеравад"]);
});

test("[013-AC11] [013-AC12] only the text of the message leaves, only for a member", async () => {
  const { first, second, id } = await friends("me", "friend");
  const message = await w.send(second, id, "Салом дӯстам");
  asked = [];
  const translate = (user, messageId, language = "en") =>
    w.call(user, "POST", `/messages/${messageId}/translation`, { language });
  assert.equal((await translate(first, message.id)).body.text, "Hello");
  assert.deepEqual(
    asked.map((url) => Object.fromEntries(url.searchParams)),
    [{ q: "Салом дӯстам", langpair: "tg|en" }],
  );
  const [stranger] = await w.people("stranger");
  assert.equal((await translate(stranger, message.id)).status, 403);
  assert.equal(asked.length, 1);
  const broken = await w.send(second, id, "Ҷавоби хато");
  const answer = await translate(first, broken.id);
  assert.deepEqual(
    [answer.status, answer.body.code],
    [503, "TRANSLATION_UNAVAILABLE"],
  );
  assert.ok(!w.s.logs.join("\n").includes("Салом дӯстам"));
});

test("[013-AC8] deleting the account removes the waiting messages", async () => {
  const { first, id } = await friends("me", "friend");
  await plan(first, id, "x", HOUR);
  await w.db.account.update({
    where: { id: first },
    data: { state: "DELETING", deleteAt: new Date(0) },
  });
  await w.s.removal.sweep();
  assert.equal(
    await w.db.scheduledMessage.count({ where: { senderId: first } }),
    0,
  );
});
