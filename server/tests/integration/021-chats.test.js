import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { startChats } from "../helpers/chats.js";
import { DAY, HOUR } from "../helpers/stories.js";
import { sendPlanReminders } from "../../src/services/chatCards.js";
import { sweepVanished } from "../../src/services/vanish.js";

let w;
before(async () => {
  w = await startChats();
});
after(() => w?.s.close());

async function friends(...names) {
  const people = await w.people(...names);
  const [first, second] = people;
  await w.follow(first, second);
  await w.follow(second, first);
  const id = await w.open(first, second);
  await w.send(second, id, "салом");
  return { people, first, second, id };
}
const card = (user, id, extra) => w.send(user, id, undefined, extra);
const see = (user, id) => w.ok(user, "POST", `/conversations/${id}/seen`, {});
const vanish = (user, id, on = true) =>
  w.ok(user, "PUT", `/conversations/${id}/vanish`, { on });
const find = async (user, id, messageId) =>
  (await w.chat(user, id)).messages.find((row) => row.id === messageId);
const at = (ms) => new Date(Date.now() + ms).toISOString();

test("[021-AC1] [021-AC3] both sides see the mode, a request and a group refuse it", async () => {
  const { first, second, id } = await friends("vana", "vanb", "vanc");
  await vanish(first, id);
  const theirs = await w.chat(second, id);
  assert.equal(theirs.vanishing, true);
  assert.equal(theirs.messages.at(-1).event.kind, "vanishOn");
  await vanish(second, id, false);
  assert.equal((await w.chat(first, id)).vanishing, false);
  const [a, b] = await w.people("stranger", "target");
  const request = await w.open(a, b);
  await w.send(a, request, "ман");
  assert.deepEqual(
    await w.code(b, "PUT", `/conversations/${request}/vanish`, { on: true }),
    [409, "VANISH_NOT_ALLOWED"],
  );
});

test("[021-AC2] a seen message is erased for both after the chat is closed, an unseen one after 24 hours", async () => {
  const { first, second, id } = await friends("seen", "seer");
  const plain = await w.send(first, id, "оддӣ");
  await vanish(first, id);
  const message = await w.send(first, id, "махфӣ");
  await sweepVanished(w.db);
  assert.ok(await find(second, id, message.id));
  await see(second, id);
  await sweepVanished(w.db, { watching: () => true });
  assert.ok(await find(second, id, message.id));
  await sweepVanished(w.db);
  for (const user of [first, second]) {
    assert.equal(await find(user, id, message.id), undefined);
    assert.ok(await find(user, id, plain.id));
  }
  const row = await w.db.message.findUnique({ where: { id: message.id } });
  assert.equal(row.body, null);
  const late = await w.send(first, id, "нодида");
  await sweepVanished(w.db, { now: new Date(Date.now() + DAY - HOUR) });
  assert.ok(await find(first, id, late.id));
  await sweepVanished(w.db, { now: new Date(Date.now() + DAY + HOUR) });
  assert.equal(await find(first, id, late.id), undefined);
});

test("[021-AC4] a reported disappearing message keeps its copy", async () => {
  const { first, second, id } = await friends("rude", "victim");
  await vanish(first, id);
  const message = await w.send(first, id, "таҳқир");
  await w.ok(second, "POST", "/reports", {
    kind: "MESSAGE",
    targetId: message.id,
    reason: "HATE",
  });
  await see(second, id);
  await sweepVanished(w.db);
  const { snapshot } = await w.db.report.findFirst({
    where: { targetId: message.id },
  });
  assert.equal(snapshot.body, "таҳқир");
});

test("[021-AC6] [021-AC7] votes change, one answer replaces another, only the author closes the poll", async () => {
  const { first, second, id } = await friends("pollster", "voter");
  const poll = { question: "Куҷо?", options: ["Боғ", "Кӯҳ", "Хона"] };
  const { id: single } = await card(first, id, { poll });
  const vote = (user, messageId, options) =>
    w.code(user, "PUT", `/messages/${messageId}/vote`, { options });
  await vote(second, single, [0]);
  await vote(second, single, [1]);
  const { options } = (await find(first, id, single)).poll;
  assert.deepEqual(
    options.map((one) => one.voters.length),
    [0, 1, 0],
  );
  assert.equal((await vote(second, single, [0, 1]))[0], 400);
  const { id: many } = await card(first, id, {
    poll: { ...poll, multiple: true },
  });
  assert.equal((await vote(second, many, [0, 2]))[0], 200);
  assert.equal(
    await w.status(second, "POST", `/messages/${single}/close`, {}),
    403,
  );
  await w.ok(first, "POST", `/messages/${single}/close`, {});
  assert.deepEqual(await vote(second, single, [2]), [409, "POLL_CLOSED"]);
  assert.equal(
    (
      await w.call(first, "POST", "/messages", {
        conversationId: id,
        clientMessageId: "bad",
        poll: { question: "?", options: ["як"] },
      })
    ).status,
    400,
  );
});

test("[021-AC8] three messages are pinned for everyone, the fourth is refused, Unsend unpins", async () => {
  const { first, second, id } = await friends("pinner", "reader");
  const ids = [];
  for (const text of ["1", "2", "3", "4"])
    ids.push((await w.send(first, id, text)).id);
  const pin = (messageId) =>
    w.code(second, "PUT", `/messages/${messageId}/pin`, {});
  const answers = await Promise.all(ids.map(pin));
  assert.equal(answers.filter(([status]) => status === 200).length, 3);
  assert.equal(
    answers.filter(([, code]) => code === "MESSAGE_PIN_LIMIT").length,
    1,
  );
  const { pins } = await w.chat(first, id);
  assert.equal(pins.length, 3);
  await w.ok(first, "DELETE", `/messages/${pins[0].id}`);
  assert.equal((await w.chat(second, id)).pins.length, 2);
});

test("[021-AC9] the background is only for its owner", async () => {
  const { first, second, id } = await friends("painter", "other");
  const file = await w.media(first, { kind: "chat-wallpaper" });
  await w.ok(first, "PATCH", `/conversations/${id}`, { wallpaperId: file.id });
  assert.equal((await w.chat(first, id)).wallpaperId, file.id);
  assert.equal((await w.chat(second, id)).wallpaperId, null);
  assert.equal(await w.status(second, "GET", `/media/${file.id}`), 403);
  assert.equal(
    await w.status(second, "PATCH", `/conversations/${id}`, {
      wallpaperId: file.id,
    }),
    403,
  );
});

test("[021-AC10] a business keeps up to 20 quick replies, others see none", async () => {
  const [shop, person] = await w.people("shop", "buyer");
  await w.db.account.update({
    where: { id: shop },
    data: { accountType: "BUSINESS" },
  });
  const add = (user, shortcut) =>
    w.code(user, "POST", "/business/replies", { shortcut, body: "Салом!" });
  assert.equal((await add(person, "hi"))[1], "BUSINESS_ONLY");
  assert.equal((await add(shop, "/Нарх"))[0], 201);
  assert.equal((await add(shop, "нарх"))[1], "QUICK_REPLY_TAKEN");
  for (let i = 1; i < 20; i += 1) await add(shop, `r${i}`);
  assert.equal((await add(shop, "last"))[1], "QUICK_REPLY_LIMIT");
  const { replies } = await w.ok(shop, "GET", "/business/replies");
  assert.equal(replies.length, 20);
  assert.equal(
    await w.status(person, "DELETE", `/business/replies/${replies[0].id}`),
    403,
  );
});

test("[021-AC11] [021-AC12] answers are shown to all and the reminder is sent once to those who may come", async () => {
  const { first, second, id } = await friends("host", "guest");
  const { id: event } = await card(first, id, {
    plan: { title: "Шом", place: "Душанбе", startsAt: at(3 * HOUR) },
  });
  const choose = (user, choice) =>
    w.ok(user, "PUT", `/messages/${event}/answer`, { choice });
  await choose(second, "MAYBE");
  await choose(first, "NO");
  const { plan } = await find(first, id, event);
  assert.equal(plan.answers.MAYBE[0].id, second);
  assert.equal(plan.mine, "NO");
  const reminders = async (user) =>
    (await w.ok(user, "GET", "/notifications")).notifications.filter(
      (row) => row.kind === "CHAT_EVENT",
    );
  await sendPlanReminders(w.db);
  assert.equal((await reminders(second)).length, 0);
  const later = new Date(Date.now() + 2 * HOUR + 1000);
  await Promise.all([
    sendPlanReminders(w.db, later),
    sendPlanReminders(w.db, later),
  ]);
  const [row, ...more] = await reminders(second);
  assert.equal(more.length, 0);
  assert.equal(row.conversationId, id);
  assert.equal(row.text, "Шом");
  assert.equal((await reminders(first)).length, 0);
});

test("[021-AC13] only the author cancels, and everyone is told", async () => {
  const { first, second, id } = await friends("boss", "team");
  const { id: event } = await card(first, id, {
    plan: { title: "Вохӯрӣ", startsAt: at(5 * HOUR) },
  });
  await see(second, id);
  const cancel = (user) =>
    w.status(user, "POST", `/messages/${event}/cancel`, {});
  assert.equal(await cancel(second), 403);
  assert.equal(await cancel(first), 200);
  const chat = await w.chat(second, id);
  assert.equal(chat.messages.at(-1).event.kind, "planCanceled");
  assert.equal(chat.unread, 1);
  assert.deepEqual(
    await w.code(second, "PUT", `/messages/${event}/answer`, {
      choice: "GOING",
    }),
    [409, "PLAN_CANCELED"],
  );
});
