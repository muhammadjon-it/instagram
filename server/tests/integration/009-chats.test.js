import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { startChats } from "../helpers/chats.js";

let w;
before(async () => {
  w = await startChats();
});
after(() => w?.s.close());

test("[009-AC1] eight starts from both sides give one chat, and an empty chat is not listed", async () => {
  const [ali, vali] = await w.people("ali", "vali");
  const ids = await Promise.all(
    Array.from({ length: 8 }, (_, i) =>
      i % 2 ? w.open(ali, vali) : w.open(vali, ali),
    ),
  );
  assert.equal(new Set(ids).size, 1);
  assert.deepEqual(await w.ids(ali), []);
  assert.equal(
    await w.status(ali, "POST", "/conversations", { accountId: ali }),
    400,
  );
  await w.send(ali, ids[0], "Салом");
  assert.deepEqual(await w.ids(ali), ids.slice(0, 1));
});

test("[009-AC2] Follow, an earlier answer and Accept decide the folder", async () => {
  const [ali, vali, madina] = await w.people("ali", "vali", "madina");
  await w.follow(vali, ali);
  const known = await w.open(ali, vali);
  await w.send(ali, known, "ба Chats");
  assert.deepEqual(await w.ids(vali), [known]);

  const stranger = await w.open(ali, madina);
  await w.send(ali, stranger, "ба Requests");
  assert.deepEqual(await w.ids(madina), []);
  assert.deepEqual(await w.ids(madina, "requests"), [stranger]);
  assert.equal((await w.list(madina)).requestCount, 1);
  // Ҳисоби Public низ истисно нест, вале Follow-и баъдина чатро мебарад.
  await w.follow(madina, ali);
  assert.deepEqual(await w.ids(madina), [stranger]);
  await w.db.follow.deleteMany({ where: { followerId: madina } });
  assert.deepEqual(await w.ids(madina, "requests"), [stranger]);

  await w.ok(madina, "POST", `/conversations/${stranger}/accept`);
  assert.deepEqual(await w.ids(madina), [stranger]);
  // Кӣ навиштааст, ҷавобро дар Chats мегирад.
  await w.send(madina, stranger, "Салом");
  assert.deepEqual(await w.ids(ali), [stranger, known]);
});

test("[009-AC3] block and a closed account stop new messages, history stays for both", async () => {
  const [ali, vali] = await w.people("ali", "vali");
  await w.follow(vali, ali);
  const id = await w.open(ali, vali);
  const { id: first } = await w.send(ali, id, "пеш аз Block");
  const tries = (user) =>
    Promise.all([
      w.code(user, "POST", "/messages", {
        conversationId: id,
        clientMessageId: `x${user}`,
        body: "нав",
      }),
      w.code(user, "PUT", `/messages/${first}/reaction`, { emoji: "❤️" }),
    ]);
  const closed = [
    [403, "FORBIDDEN"],
    [403, "FORBIDDEN"],
  ];
  await w.block(vali, ali);
  for (const user of [ali, vali]) {
    assert.deepEqual(await tries(user), closed);
    assert.deepEqual(await w.texts(user, id), ["пеш аз Block"]);
    assert.equal((await w.chat(user, id)).canSend, false);
  }
  assert.deepEqual(
    await w.code(ali, "POST", "/conversations", { accountId: vali }),
    [403, "FORBIDDEN"],
  );
  await w.block(vali, ali, false);
  await w.account(vali, { state: "DEACTIVATED" });
  assert.deepEqual(await tries(ali), closed);
  const chat = await w.chat(ali, id);
  assert.deepEqual(chat.other, { id: vali, deleted: true });
  assert.equal(chat.presence, null);
});

test("[009-AC4] restrict moves the chat to requests and stops Seen, undo brings it back", async () => {
  const [ali, vali] = await w.people("ali", "vali");
  await w.follow(vali, ali);
  const id = await w.open(ali, vali);
  const first = await w.send(ali, id, "як");
  await w.ok(vali, "POST", `/conversations/${id}/seen`);
  assert.equal((await w.chat(ali, id)).otherSeenSeq, first.seq);

  await w.restrict(vali, ali, { restricted: true });
  await w.send(ali, id, "ду");
  assert.deepEqual(await w.ids(vali), []);
  assert.deepEqual(await w.ids(vali, "requests"), [id]);
  await w.ok(vali, "POST", `/conversations/${id}/seen`);
  const mine = await w.chat(ali, id);
  assert.equal(mine.otherSeenSeq, first.seq, "Seen did not move");
  assert.equal(mine.canSend, true, "ali is not told");
  assert.ok(!("restrictedByOther" in mine));

  await w.restrict(vali, ali, { restricted: false });
  assert.deepEqual(await w.ids(vali), [id]);
});

test("[009-AC5] the list goes from the newest message, in pages without repeats", async () => {
  const [ali] = await w.people("ali");
  const others = await w.people(
    ...Array.from({ length: 23 }, (_, i) => `p${i}`),
  );
  const ids = [];
  for (const other of others) {
    ids.unshift(await w.open(ali, other));
    await w.send(ali, ids[0], "Салом");
  }
  const first = await w.list(ali);
  assert.equal(first.conversations.length, 20);
  const rest = await w.ok(
    ali,
    "GET",
    `/conversations?cursor=${first.nextCursor}`,
  );
  assert.equal(rest.nextCursor, null);
  assert.deepEqual(
    [...first.conversations, ...rest.conversations].map((chat) => chat.id),
    ids,
  );
  await w.send(ali, ids.at(-1), "аз нав");
  const [top] = (await w.list(ali)).conversations;
  assert.equal(top.id, ids.at(-1));
  assert.equal(top.lastMessage.body, "аз нав");
  assert.equal(top.other.username.startsWith("p0"), true);
  for (const query of ["folder=x", "cursor=-1", "cursor=a"])
    assert.equal(await w.status(ali, "GET", `/conversations?${query}`), 400);
});

test("[009-AC6] a request is read without Seen, answered only after Accept, deleted only for me", async () => {
  const [ali, vali] = await w.people("ali", "vali");
  const id = await w.open(ali, vali);
  const message = await w.send(ali, id, "Салом");
  const request = await w.chat(vali, id);
  assert.deepEqual([request.pending, request.canSend], [true, false]);
  await w.ok(vali, "POST", `/conversations/${id}/seen`);
  assert.equal((await w.chat(ali, id)).otherSeenSeq, 0);
  assert.deepEqual(
    await w.code(vali, "POST", "/messages", {
      conversationId: id,
      clientMessageId: "a",
      body: "ҷавоб",
    }),
    [409, "REQUEST_PENDING"],
  );
  assert.deepEqual(
    await w.code(vali, "PUT", `/messages/${message.id}/reaction`, {
      emoji: "❤️",
    }),
    [409, "REQUEST_PENDING"],
  );

  await w.ok(vali, "DELETE", `/conversations/${id}`);
  assert.deepEqual(await w.ids(vali, "requests"), []);
  assert.deepEqual(await w.texts(ali, id), ["Салом"]);
  // Паёми нави ҳамон шахс боз дархост аст.
  await w.send(ali, id, "Боз ман");
  assert.deepEqual(await w.ids(vali, "requests"), [id]);
  const accepted = await w.ok(vali, "POST", `/conversations/${id}/accept`);
  assert.deepEqual([accepted.folder, accepted.canSend], ["CHATS", true]);
  await w.send(vali, id, "ҷавоб");
});

test("[009-AC7] the number counts unread chats, not messages and not requests", async () => {
  const [ali, vali, madina] = await w.people("ali", "vali", "madina");
  await w.follow(ali, vali);
  const known = await w.open(vali, ali);
  for (const body of ["як", "ду", "се"]) await w.send(vali, known, body);
  await w.send(madina, await w.open(madina, ali), "дархост");
  assert.equal(await w.unread(ali), 1);
  assert.equal((await w.list(ali)).conversations[0].unread, 3);
  const seen = await w.ok(ali, "POST", `/conversations/${known}/seen`);
  assert.equal(seen.unread, 0);
  assert.equal(await w.unread(ali), 0);
  assert.equal(await w.unread(vali), 0, "own messages are not unread");
});

test("[009-AC9] deleting a chat clears it only for me, a new message starts without history", async () => {
  const [ali, vali] = await w.people("ali", "vali");
  await w.follow(ali, vali);
  const id = await w.open(ali, vali);
  await w.send(ali, id, "кӯҳна");
  const old = await w.send(ali, id, "кӯҳнаи дигар");
  await w.ok(ali, "DELETE", `/conversations/${id}`);
  assert.deepEqual(await w.ids(ali), []);
  assert.deepEqual(await w.texts(vali, id), ["кӯҳна", "кӯҳнаи дигар"]);
  await w.ok(vali, "POST", `/conversations/${id}/accept`);
  const reply = await w.send(vali, id, "нав", { replyToId: old.id });
  assert.deepEqual(await w.ids(ali), [id]);
  const { messages } = await w.chat(ali, id);
  assert.deepEqual(
    messages.map((message) => message.body),
    ["нав"],
  );
  assert.deepEqual(messages[0].replyTo, { available: false });
  assert.equal(reply.replyTo.body, "кӯҳнаи дигар");
  // Паёми ҳазфкардаи худро дигар идора кардан мумкин нест.
  assert.equal(await w.status(ali, "DELETE", `/messages/${old.id}`), 403);
  const { messages: changes } = await w.ok(
    ali,
    "GET",
    `/conversations/${id}/changes?since=0`,
  );
  assert.equal(changes.length, 1);
});

test("[009-AC8] chats by name and own messages by text, in three spellings", async () => {
  const [ali, vali, sami] = await w.people("ali", "vali", "sami");
  await w.db.profile.update({
    where: { accountId: vali },
    data: { displayName: "Муҳаммадҷон Раҳимов" },
  });
  const id = await w.open(ali, vali);
  const hit = await w.send(ali, id, "Пагоҳ ба Хуҷанд меравем, 100%");
  const gone = await w.send(ali, id, "Хуҷанд бозпас");
  await w.ok(ali, "DELETE", `/messages/${gone.id}`);
  const find = (user, q) =>
    w.ok(user, "GET", `/conversations/search?q=${encodeURIComponent(q)}`);
  for (const q of ["Мухаммадчон", "muhammadjon", "Муҳаммадҷон"])
    assert.deepEqual(
      (await find(ali, q)).conversations.map((chat) => chat.id),
      [id],
      q,
    );
  for (const q of ["хучанд", "Khujand", "100%"]) {
    const { messages } = await find(ali, q);
    assert.deepEqual(
      messages.map((message) => message.id),
      [hit.id],
      q,
    );
    assert.equal(messages[0].other.id, vali);
  }
  for (const q of ["%%", "_"])
    assert.equal((await find(ali, q)).messages.length, 0);
  const strange = await find(sami, "Хуҷанд");
  assert.deepEqual(strange, { conversations: [], messages: [] });
  await w.ok(ali, "DELETE", `/conversations/${id}`);
  assert.equal((await find(ali, "Хуҷанд")).messages.length, 0);
  assert.equal(await w.status(ali, "GET", "/conversations/search?q="), 400);
});
