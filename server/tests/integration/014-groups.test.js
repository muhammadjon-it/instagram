import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { startChats } from "../helpers/chats.js";

let shift = 0;
let w;
before(async () => {
  w = await startChats({ now: () => new Date(Date.now() + shift) });
});
after(() => w?.s.close());

const make = (user, accountIds, title) =>
  w.ok(user, "POST", "/groups", { accountIds, ...(title && { title }) });
// Гурӯҳе, ки ҳама онро қабул кардаанд.
async function group(...names) {
  const [admin, ...others] = await w.people(...names);
  for (const other of others) await w.follow(other, admin);
  const { id } = await make(admin, others, "Синфи мо");
  return { id, admin, others };
}
const add = (user, id, accountIds) =>
  w.code(user, "POST", `/groups/${id}/members`, { accountIds });
const remove = (user, id, accountId) =>
  w.code(user, "DELETE", `/groups/${id}/members/${accountId}`);
const leave = (user, id) => w.ok(user, "POST", `/groups/${id}/leave`, {});
const info = async (user, id) => (await w.chat(user, id)).group;
const events = async (user, id) =>
  (await w.chat(user, id)).messages
    .filter((row) => row.event)
    .map((row) => row.event.kind);

test("[014-AC1] 3 to 10 people, the creator is the admin, the eleventh is refused", async () => {
  const people = await w.people(..."abcdefghijkl".split(""));
  const [me, ...rest] = people;
  assert.equal(
    (await w.code(me, "POST", "/groups", { accountIds: [rest[0]] }))[0],
    400,
  );
  assert.deepEqual(
    await w.code(me, "POST", "/groups", { accountIds: rest.slice(0, 10) }),
    [409, "GROUP_FULL"],
  );
  const chat = await make(me, rest.slice(0, 8));
  assert.equal(chat.group.adminId, me);
  assert.equal(chat.group.members.length, 9);
  // Як ҷой монд, ду илова ҳамзамон меоянд.
  const answers = await Promise.all([
    add(me, chat.id, [rest[8]]),
    add(me, chat.id, [rest[9]]),
  ]);
  assert.deepEqual(answers.map(([status]) => status).sort(), [200, 409]);
  assert.equal((await info(me, chat.id)).members.length, 10);
});

test("[014-AC2] any member changes the name and the photo, the note stays in the chat", async () => {
  const { id, admin, others } = await group("admin", "b", "c");
  await w.ok(others[0], "PATCH", `/groups/${id}`, { title: "  Нав   ном " });
  assert.equal((await info(admin, id)).title, "Нав ном");
  const photo = await w.media(others[0], { kind: "avatar" });
  await w.ok(others[0], "PATCH", `/groups/${id}`, { avatarMediaId: photo.id });
  assert.equal((await info(admin, id)).avatarMediaId, photo.id);
  const [stranger] = await w.people("stranger");
  assert.equal(
    await w.status(stranger, "PATCH", `/groups/${id}`, { title: "x" }),
    403,
  );
  assert.equal(
    await w.status(admin, "PATCH", `/groups/${id}`, { title: "а".repeat(101) }),
    400,
  );
  const open = async (user) =>
    (
      await fetch(`${w.s.base}/api/media/${photo.id}`, {
        headers: { "x-test-user": user },
      })
    ).status;
  assert.equal(await open(others[1]), 200);
  assert.deepEqual(await events(admin, id), ["created", "renamed", "photo"]);
});

test("[014-AC3] only the admin adds and removes, a block is refused without a reason", async () => {
  const { id, admin, others } = await group("admin", "b", "c");
  const [extra, blocked] = await w.people("extra", "blocked");
  await w.block(blocked, admin);
  assert.equal((await add(others[0], id, [extra]))[0], 403);
  assert.equal((await remove(others[0], id, others[1]))[0], 403);
  assert.deepEqual(await add(admin, id, [blocked]), [403, "FORBIDDEN"]);
  assert.equal((await add(admin, id, [extra]))[0], 200);
  assert.equal((await remove(admin, id, extra))[0], 200);
  assert.equal((await info(admin, id)).members.length, 3);
});

test("[014-AC4] the oldest member becomes the admin when the admin leaves or is disabled", async () => {
  const { id, admin, others } = await group("admin", "b", "c", "d");
  await leave(admin, id);
  assert.equal((await info(others[0], id)).adminId, others[0]);
  await w.db.account.update({
    where: { id: others[1] },
    data: { state: "DEACTIVATED" },
  });
  await leave(others[0], id);
  assert.equal((await info(others[2], id)).adminId, others[2]);
  await w.send(others[2], id, "ҳанӯз кор мекунад");
});

test("[014-AC5] who left keeps the old history, sees nothing new and can not write", async () => {
  const { id, admin, others } = await group("admin", "b", "c");
  await w.send(admin, id, "пеш");
  await remove(admin, id, others[0]);
  const file = await w.media(admin, { kind: "message-image" });
  await w.send(admin, id, "баъд", { mediaId: file.id });
  const chat = await w.chat(others[0], id);
  assert.deepEqual(chat.messages.map((row) => row.body).filter(Boolean), [
    "пеш",
  ]);
  assert.equal(chat.canSend, false);
  assert.equal(
    (
      await w.code(others[0], "POST", "/messages", {
        conversationId: id,
        clientMessageId: "x",
        body: "x",
      })
    )[0],
    403,
  );
  assert.equal(await w.status(others[0], "GET", `/media/${file.id}`), 403);
  const { messages } = await w.ok(
    others[0],
    "GET",
    `/conversations/${id}/changes?since=0`,
  );
  assert.ok(!messages.some((row) => row.body === "баъд"));
});

test("[014-AC6] added by somebody I do not follow: a request, no Seen and no answer before Accept", async () => {
  const [admin, friend, wary] = await w.people("admin", "friend", "wary");
  await w.follow(friend, admin);
  const { id } = await make(admin, [friend, wary]);
  const { seq } = await w.send(admin, id, "салом ба ҳама");
  assert.deepEqual(await w.ids(wary, "requests"), [id]);
  assert.deepEqual(await w.ids(friend), [id]);
  await w.ok(wary, "POST", `/conversations/${id}/seen`);
  const seen = async () =>
    (await info(admin, id)).members.find((row) => row.id === wary).seenSeq;
  assert.ok((await seen()) < seq);
  const write = () =>
    w.code(wary, "POST", "/messages", {
      conversationId: id,
      clientMessageId: "w",
      body: "ман",
    });
  assert.deepEqual(await write(), [409, "REQUEST_PENDING"]);
  await w.ok(wary, "POST", `/conversations/${id}/accept`);
  assert.equal((await write())[0], 201);
  await w.ok(wary, "POST", `/conversations/${id}/seen`);
  assert.ok((await seen()) >= seq);
});

test("[014-AC7] a block does not break an existing group", async () => {
  const { id, admin, others } = await group("admin", "b", "c");
  await w.block(others[0], others[1]);
  await w.send(others[0], id, "аз b");
  await w.send(others[1], id, "аз c");
  for (const user of others)
    assert.deepEqual((await w.texts(user, id)).filter(Boolean), [
      "аз b",
      "аз c",
    ]);
  assert.equal((await info(admin, id)).members.length, 3);
});

test("[014-AC8] [014-AC9] reply, edit, reaction, unsend, the name of the sender and who has seen it", async () => {
  const { id, admin, others } = await group("admin", "b", "c");
  const first = await w.send(admin, id, "асл");
  const reply = await w.send(others[0], id, "ҷавоб", { replyToId: first.id });
  assert.equal(reply.replyTo.sender.id, admin);
  assert.equal(reply.sender.id, others[0]);
  await w.ok(admin, "PATCH", `/messages/${first.id}`, { body: "нав" });
  await w.ok(others[1], "PUT", `/messages/${first.id}/reaction`, {
    emoji: "❤️",
  });
  const seen = (await w.chat(others[1], id)).messages.find(
    (row) => row.id === first.id,
  );
  assert.deepEqual([seen.body, seen.reactions.length], ["нав", 1]);
  await w.ok(others[1], "POST", `/conversations/${id}/seen`);
  const members = (await info(admin, id)).members;
  assert.deepEqual(
    members
      .filter((row) => row.id !== admin && row.seenSeq >= reply.seq)
      .map((row) => row.id),
    [others[1]],
  );
  await w.ok(others[0], "DELETE", `/messages/${reply.id}`);
  assert.ok(!(await w.texts(admin, id)).includes("ҷавоб"));
  const event = (await w.chat(admin, id)).messages.find((row) => row.event);
  assert.equal(
    await w.status(admin, "DELETE", `/messages/${event.id}`),
    403,
    "a service line can not be taken back",
  );
});

test("[014-AC10] a card is checked for each member apart", async () => {
  const { id, admin, others } = await group("admin", "b", "c");
  const [author] = await w.people("author");
  await w.db.account.update({
    where: { id: author },
    data: { visibility: "PRIVATE" },
  });
  await w.follow(admin, author);
  await w.follow(others[0], author);
  const story = await w.story(author);
  const card = { kind: "STORY", id: story.id };
  await w.send(admin, id, undefined, { card });
  const available = async (user) =>
    (await w.chat(user, id)).messages.at(-1).card.available;
  assert.equal(await available(others[0]), true);
  assert.equal(await available(others[1]), false);
});

test("[014-AC11] service lines, own settings, and a waiting message of who left is Failed", async () => {
  const { id, admin, others } = await group("admin", "b", "c", "d");
  const settings = { pinned: true, mute: "1h", theme: "DARK" };
  const mine = await w.ok(others[0], "PATCH", `/conversations/${id}`, settings);
  assert.deepEqual([mine.pinned, mine.theme], [true, "DARK"]);
  assert.equal((await w.chat(admin, id)).pinned, false);
  const plan = (user, body) =>
    w.ok(user, "POST", `/conversations/${id}/scheduled`, {
      body,
      sendAt: new Date(Date.now() + shift + 3_600_000).toISOString(),
    });
  await plan(others[0], "намеравад");
  await plan(others[1], "меравад");
  await leave(others[0], id);
  await remove(admin, id, others[2]);
  shift += 7_200_000;
  await w.s.scheduler.run();
  const { scheduled } = await w.ok(
    others[0],
    "GET",
    `/conversations/${id}/scheduled`,
  );
  assert.deepEqual(
    scheduled.map((row) => row.state),
    ["FAILED"],
  );
  assert.deepEqual((await w.texts(admin, id)).filter(Boolean), ["меравад"]);
  assert.deepEqual(await events(admin, id), ["created", "left", "removed"]);
});
