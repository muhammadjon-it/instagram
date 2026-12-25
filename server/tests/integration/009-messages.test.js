import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { access } from "node:fs/promises";
import { startChats } from "../helpers/chats.js";

let w;
let ali;
let vali;
let sami;
let id;
before(async () => {
  w = await startChats();
  [ali, vali, sami] = await w.people("ali", "vali", "sami");
  await w.follow(vali, ali);
  id = await w.open(ali, vali);
  await w.ok(vali, "POST", `/conversations/${id}/accept`);
});
after(() => w?.s.close());
const post = (user, body) =>
  w.code(user, "POST", "/messages", { conversationId: id, ...body });
const last = async (user) => (await w.chat(user, id)).messages.at(-1);

test("[009-AC10] 1 to 1000 characters are kept as typed, an empty text is refused", async () => {
  const text = "Салом 👋🏽\n<b>ғафс</b>\n  ду фосила";
  assert.equal((await w.send(ali, id, text)).body, text);
  assert.equal((await last(vali)).body, text);
  assert.equal((await w.send(ali, id, "а".repeat(1000))).body.length, 1000);
  for (const body of ["", "  \n ", null, 5, "а".repeat(1001), "\0", "\ud800"])
    assert.equal(
      (await post(ali, { clientMessageId: "bad", body }))[0],
      400,
      JSON.stringify(body),
    );
});

test("[009-AC12] a repeat with the same number keeps one message and answers 200", async () => {
  const body = { conversationId: id, clientMessageId: "same", body: "як бор" };
  const answers = await Promise.all(
    Array.from({ length: 6 }, () => w.call(ali, "POST", "/messages", body)),
  );
  assert.deepEqual(
    answers.map(({ status }) => status).sort(),
    [200, 200, 200, 200, 200, 201],
  );
  assert.equal(new Set(answers.map((answer) => answer.body.id)).size, 1);
  assert.equal(
    await w.db.message.count({ where: { clientMessageId: "same" } }),
    1,
  );
});

test("[009-AC13] concurrent messages keep one order, changes and pages miss nothing", async () => {
  const before = (await last(ali)).version;
  // Аз ҳарду тараф, ҳар дафъа чор паёми ҳамзамон.
  for (let i = 0; i < 34; i += 4)
    await Promise.all(
      Array.from({ length: Math.min(4, 34 - i) }, (_, k) =>
        w.send(k % 2 ? ali : vali, id, `паём ${i + k}`),
      ),
    );
  const { messages: changes } = await w.ok(
    ali,
    "GET",
    `/conversations/${id}/changes?since=${before}`,
  );
  assert.equal(changes.length, 34);
  const first = await w.chat(ali, id);
  assert.equal(first.messages.length, 30);
  const older = await w.ok(
    ali,
    "GET",
    `/conversations/${id}/messages?before=${first.nextCursor}`,
  );
  const seqs = [...older.messages, ...first.messages].map((m) => m.seq);
  assert.deepEqual(
    seqs,
    [...new Set(seqs)].sort((a, b) => a - b),
  );
  const target = older.messages[0];
  const around = await w.ok(
    ali,
    "GET",
    `/conversations/${id}/messages?around=${target.seq}`,
  );
  assert.ok(around.messages.some((message) => message.id === target.id));
  assert.equal(around.messages.at(-1).id, first.messages.at(-1).id);
});

test("[009-AC14] a reply carries the original, and says so when it is gone", async () => {
  const original = await w.send(ali, id, "асл");
  const reply = await w.send(vali, id, "ҷавоб", { replyToId: original.id });
  assert.deepEqual(
    [reply.replyTo.id, reply.replyTo.body, reply.replyTo.senderId],
    [original.id, "асл", ali],
  );
  await w.ok(ali, "DELETE", `/messages/${original.id}`);
  assert.deepEqual((await last(ali)).replyTo, { available: false });
  const [zara] = await w.people("zara");
  const foreign = await w.send(ali, await w.open(ali, zara), "чати дигар");
  for (const replyToId of [foreign.id, original.id, "x", 5])
    assert.equal(
      (await post(vali, { clientMessageId: "r", body: "a", replyToId }))[0],
      400,
    );
});

test("[009-AC15] one emoji per person: another one replaces it, removing clears it", async () => {
  const message = await w.send(ali, id, "расм");
  const react = (user, emoji) =>
    w.ok(user, "PUT", `/messages/${message.id}/reaction`, { emoji });
  await react(vali, "❤️");
  await react(ali, "👨‍👩‍👧");
  const both = await react(vali, "😂");
  assert.deepEqual(
    both.reactions.map((row) => row.emoji).sort(),
    ["👨‍👩‍👧", "😂"].sort(),
  );
  assert.ok(both.version > message.version);
  const left = await w.ok(vali, "DELETE", `/messages/${message.id}/reaction`);
  assert.deepEqual(left.reactions, [{ accountId: ali, emoji: "👨‍👩‍👧" }]);
  for (const emoji of ["", "a", "❤️❤️", "1", null])
    assert.equal(
      await w.status(vali, "PUT", `/messages/${message.id}/reaction`, {
        emoji,
      }),
      400,
    );
});

test("[009-AC16] only the sender edits, only the text and only for 15 minutes", async () => {
  const message = await w.send(ali, id, "хато");
  const edit = (user, body) =>
    w.code(user, "PATCH", `/messages/${message.id}`, { body });
  assert.equal((await edit(vali, "бегона"))[0], 403);
  assert.equal((await edit(ali, " "))[0], 400);
  const edited = await w.ok(ali, "PATCH", `/messages/${message.id}`, {
    body: "дуруст",
  });
  assert.ok(edited.editedAt);
  assert.equal((await last(vali)).body, "дуруст");
  const age = (ms) =>
    w.db.message.update({
      where: { id: message.id },
      data: { createdAt: new Date(Date.now() - ms) },
    });
  await age(14.8 * 60_000);
  assert.equal((await edit(ali, "ҳанӯз мумкин"))[0], 200);
  await age(15 * 60_000 + 500);
  assert.deepEqual(await edit(ali, "дер"), [409, "EDIT_EXPIRED"]);
});

test("[009-AC17] unsend removes text, file and reaction for both at any time", async () => {
  const media = await w.media(ali, { kind: "message-image" });
  const message = await w.send(ali, id, "бо акс", { mediaId: media.id });
  await w.ok(vali, "PUT", `/messages/${message.id}/reaction`, { emoji: "❤️" });
  await w.db.message.update({
    where: { id: message.id },
    data: { createdAt: new Date("2026-01-01") },
  });
  assert.equal(await w.status(vali, "DELETE", `/messages/${message.id}`), 403);
  const answer = await w.ok(ali, "DELETE", `/messages/${message.id}`);
  assert.equal(answer.unsent, true);
  assert.ok(!JSON.stringify(answer).includes("бо акс"));
  for (const user of [ali, vali])
    assert.ok(
      !(await w.chat(user, id)).messages.some((m) => m.id === message.id),
    );
  // Браузери аз шабака баромада хабарро аз changes мегирад.
  const { messages } = await w.ok(
    vali,
    "GET",
    `/conversations/${id}/changes?since=${message.version}`,
  );
  assert.deepEqual(
    messages.map((m) => [m.id, m.unsent, "body" in m]),
    [[message.id, true, false]],
  );
  assert.equal(await w.db.media.count({ where: { id: media.id } }), 0);
  assert.equal(await w.db.messageReaction.count(), 1, "only the older one");
  await new Promise((resolve) => setTimeout(resolve, 100));
  await assert.rejects(access(w.s.storage.pathOf(media.objectKey)));
});

test("[009-AC18] [009-AC19] a file is sent once, by its owner and only when it is ready", async () => {
  const send = (user, mediaId) =>
    post(user, { clientMessageId: `f${mediaId}`, mediaId });
  const waiting = await w.media(ali, {
    kind: "message-video",
    mimeType: "video/mp4",
    state: "PROCESSING",
  });
  assert.deepEqual(await send(ali, waiting.id), [409, "MEDIA_NOT_READY"]);
  const photo = await w.media(ali, { kind: "message-image" });
  assert.equal((await send(vali, photo.id))[0], 403);
  assert.equal(
    await w.status(vali, "GET", `/media/${photo.id}`),
    403,
    "nothing is open before it is sent",
  );
  assert.equal((await send(ali, photo.id))[0], 201);
  assert.deepEqual(
    await post(ali, { clientMessageId: "twice", mediaId: photo.id }),
    [409, "CONFLICT"],
  );
  assert.equal(
    (await send(ali, (await w.media(ali, { kind: "story" })).id))[0],
    400,
  );
  const files = await w.ok(vali, "GET", `/conversations/${id}/media`);
  assert.deepEqual(
    files.messages.map((m) => m.media.id),
    [photo.id],
  );
  const open = (user) =>
    fetch(`${w.s.base}/api/media/${photo.id}`, {
      headers: { "x-test-user": user },
    }).then((res) => res.status);
  assert.deepEqual([await open(vali), await open(sami)], [200, 403]);
});

test("[009-AC35] a third person gets the same refusal everywhere, as for a missing chat", async () => {
  const message = await w.send(ali, id, "махфӣ");
  const calls = (chat, item) => [
    ["GET", `/conversations/${chat}`],
    ["GET", `/conversations/${chat}/messages`],
    ["GET", `/conversations/${chat}/changes?since=0`],
    ["GET", `/conversations/${chat}/media`],
    ["POST", `/conversations/${chat}/accept`],
    ["POST", `/conversations/${chat}/seen`],
    ["DELETE", `/conversations/${chat}`],
    ["PATCH", `/messages/${item}`, { body: "а" }],
    ["DELETE", `/messages/${item}`],
    ["PUT", `/messages/${item}/reaction`, { emoji: "❤️" }],
    ["DELETE", `/messages/${item}/reaction`],
    [
      "POST",
      "/messages",
      { conversationId: chat, clientMessageId: "s", body: "а" },
    ],
    ["POST", "/reports", { kind: "MESSAGE", targetId: item, reason: "SPAM" }],
  ];
  const real = calls(id, message.id);
  const missing = calls("none", "none");
  for (const [index, call] of real.entries()) {
    const key = { "idempotency-key": `k${index}` };
    const answer = await w.code(sami, call[0], call[1], call[2], key);
    assert.deepEqual(answer, [403, "FORBIDDEN"], call.join(" "));
    assert.deepEqual(
      await w.code(sami, ...missing[index].concat(call[2] ? [] : [undefined]), {
        "idempotency-key": `n${index}`,
      }),
      answer,
    );
  }
  assert.ok(!w.s.logs.join("").includes("махфӣ"), "text is never logged");
});
