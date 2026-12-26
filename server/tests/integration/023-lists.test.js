import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { startChats } from "../helpers/chats.js";

let w;
before(async () => {
  w = await startChats();
});
after(() => w?.s.close());

const hide = (owner, target, on = true) =>
  w.ok(
    owner,
    on ? "PUT" : "DELETE",
    `/people-lists/story-hidden/members/${target}`,
  );
const newList = async (owner, name, ...members) => {
  const { id } = await w.ok(owner, "POST", "/people-lists", { name });
  for (const member of members)
    await w.ok(owner, "PUT", `/people-lists/${id}/members/${member}`);
  return id;
};
const inBar = async (user, owner) =>
  JSON.stringify(await w.ok(user, "GET", "/stories/bar")).includes(owner);
const sees = async (user, id) =>
  (await w.status(user, "GET", `/stories/${id}`)) === 200;
const channel = (owner, title = "Канал") =>
  w.ok(owner, "POST", "/channels", { title });
const join = (user, id) => w.ok(user, "POST", `/channels/${id}/join`, {});

test("[023-AC1] [023-AC2] a hidden person sees the story neither in the bar nor by link, and is not told", async () => {
  const [owner, hidden, other] = await w.people("owner", "hidden", "other");
  await w.follow(hidden, owner);
  await w.follow(other, owner);
  const story = await w.story(owner);
  assert.equal(await sees(hidden, story.id), true);
  assert.equal(await inBar(hidden, owner), true);
  await hide(owner, hidden);
  assert.equal(await sees(hidden, story.id), false);
  assert.equal(await inBar(hidden, owner), false);
  assert.equal(await sees(other, story.id), true);
  assert.equal(
    await w.db.notification.count({ where: { recipientId: hidden } }),
    0,
  );
  await hide(owner, hidden, false);
  assert.equal(await sees(hidden, story.id), true);
});

test("[023-AC3] only the people of the list see the story, close friends do not", async () => {
  const [owner, inside, close] = await w.people("lister", "inside", "close");
  await w.follow(inside, owner);
  await w.follow(close, owner);
  await w.close(owner, close);
  const listId = await newList(owner, "Оила", inside);
  const story = await w.story(owner, { audience: "LIST", listId });
  assert.equal(await sees(inside, story.id), true);
  assert.equal(await sees(close, story.id), false);
  const theirs = await w.ok(inside, "GET", `/stories/${story.id}`);
  assert.equal(theirs.audience, "ALL");
  assert.equal(
    await w.db.notification.count({ where: { recipientId: inside } }),
    0,
  );
  await w.ok(owner, "DELETE", `/people-lists/${listId}`);
  assert.equal(await sees(inside, story.id), false);
});

test("[023-AC4] ten lists at most, an empty or foreign list is refused", async () => {
  const [owner, friend] = await w.people("many", "friend");
  await w.follow(friend, owner);
  const ids = [];
  for (let i = 0; i < 10; i += 1) ids.push(await newList(owner, `Р${i}`));
  assert.deepEqual(
    await w.code(owner, "POST", "/people-lists", { name: "11" }),
    [409, "LIST_LIMIT"],
  );
  const note = { body: "салом", audience: "LIST", listId: ids[0] };
  assert.deepEqual(await w.code(owner, "PUT", "/notes", note), [
    409,
    "LIST_EMPTY",
  ]);
  assert.equal(await w.status(friend, "PUT", "/notes", note), 403);
  assert.equal(
    await w.status(friend, "GET", `/people-lists/${ids[0]}/members`),
    403,
  );
});

test("[023-AC5] only the owner writes in a channel, members read, react and vote", async () => {
  const [owner, member] = await w.people("chan", "member");
  const { id } = await channel(owner);
  const first = await w.send(owner, id, "хабари аввал");
  await join(member, id);
  const chat = await w.chat(member, id);
  assert.equal(chat.canSend, false);
  assert.ok((await w.texts(member, id)).includes("хабари аввал"));
  const message = {
    conversationId: id,
    clientMessageId: "x1",
    body: "ман ҳам",
  };
  assert.equal(await w.status(member, "POST", "/messages", message), 403);
  await w.ok(member, "PUT", `/messages/${first.id}/reaction`, { emoji: "❤️" });
  const poll = await w.send(owner, id, undefined, {
    poll: { question: "Кай?", options: ["Имрӯз", "Фардо"], multiple: false },
  });
  await w.ok(member, "PUT", `/messages/${poll.id}/vote`, { options: [0] });
});

test("[023-AC6] members do not see each other, the owner sees them all", async () => {
  const [owner, one, two] = await w.people("boss", "one", "two");
  const { id } = await channel(owner);
  await join(one, id);
  await join(two, id);
  const { group } = await w.chat(one, id);
  assert.deepEqual(
    group.members.map((row) => row.id),
    [owner],
  );
  assert.equal(group.memberCount, 3);
  assert.equal(await w.status(one, "GET", `/channels/${id}/members`), 403);
  const { accounts } = await w.ok(owner, "GET", `/channels/${id}/members`);
  // Соҳиб худро дар рӯйхат намебинад.
  assert.equal(accounts.length, 2);
});

test("[023-AC7] a private account cannot create a channel, block removes the member", async () => {
  const [owner, member, closed] = await w.people("pub", "out", "closed");
  await w.account(closed, { visibility: "PRIVATE" });
  assert.deepEqual(await w.code(closed, "POST", "/channels", { title: "Не" }), [
    409,
    "CHANNEL_PUBLIC_ONLY",
  ]);
  const { id } = await channel(owner);
  await join(member, id);
  await w.block(owner, member);
  assert.equal(await w.status(member, "POST", `/channels/${id}/join`, {}), 403);
  const row = await w.db.conversationParticipant.findFirst({
    where: { conversationId: id, accountId: member },
  });
  assert.notEqual(row.leftSeq, null);
});

test("[023-AC8] a member leaves and returns, the owner closes the channel for everyone", async () => {
  const [owner, member] = await w.people("closer", "guest");
  const { id } = await channel(owner);
  await join(member, id);
  await w.ok(member, "POST", `/channels/${id}/leave`, {});
  await join(member, id);
  await w.ok(owner, "POST", `/channels/${id}/leave`, {});
  assert.equal((await w.chat(member, id)).group.left, true);
  assert.equal(await w.status(member, "POST", `/channels/${id}/join`, {}), 403);
});

test("[023-AC9] [023-AC10] note comments need the permission, the owner deletes them", async () => {
  const [owner, friend, stranger] = await w.people("noter", "pal", "far");
  await w.follow(owner, friend);
  await w.follow(friend, owner);
  const put = (extra) =>
    w.ok(owner, "PUT", "/notes", {
      body: "дар роҳ",
      audience: "FRIENDS",
      ...extra,
    });
  const closed = await put({});
  const text = { body: "роҳи сафед" };
  assert.equal(
    await w.status(friend, "POST", `/notes/${closed.id}/comments`, text),
    403,
  );
  const note = await put({ commentsOn: true, place: "Душанбе" });
  assert.equal(note.place, "Душанбе");
  const { comments } = await w.ok(
    friend,
    "POST",
    `/notes/${note.id}/comments`,
    text,
  );
  assert.equal(comments[0].body, text.body);
  assert.equal(
    await w.status(stranger, "GET", `/notes/${note.id}/comments`),
    403,
  );
  await w.ok(owner, "DELETE", `/notes/comments/${comments[0].id}`);
  assert.deepEqual(
    (await w.ok(friend, "GET", `/notes/${note.id}/comments`)).comments,
    [],
  );
});
