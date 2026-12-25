import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { startChats } from "../helpers/chats.js";

let w;
before(async () => {
  w = await startChats();
});
after(() => w?.s.close());

let number = 0;
const share = (user, card, accountIds, extra = {}) =>
  w.ok(user, "POST", "/shares", {
    card,
    accountIds,
    key: `k${(number += 1)}`,
    ...extra,
  });
const shares = async (id) =>
  (await w.db.post.findUnique({ where: { id } })).shareCount;
const card = async (user, conversationId) =>
  (await w.chat(user, conversationId)).messages.at(-1).card;

test("[009-AC22] friends first, search finds everybody without a block", async () => {
  const [me, friend, chat, followed, fan, stranger, blocked] = await w.people(
    "me",
    "zz_friend",
    "yy_chat",
    "xx_followed",
    "ww_fan",
    "vv_stranger",
    "uu_blocked",
  );
  await w.follow(me, friend);
  await w.follow(friend, me);
  await w.follow(me, followed);
  await w.follow(fan, me);
  await w.send(me, await w.open(me, chat), "Салом");
  await w.follow(me, blocked);
  await w.block(blocked, me);
  const list = async (q = "") =>
    (
      await w.ok(me, "GET", `/shares/people?q=${encodeURIComponent(q)}`)
    ).people.map((person) => person.id);
  assert.deepEqual(await list(), [friend, chat, followed, fan]);
  assert.deepEqual(await list("vv_str"), [stranger]);
  assert.deepEqual(await list("uu_blo"), []);
  await w.account(stranger, { state: "DEACTIVATED" });
  assert.deepEqual(await list("vv_str"), []);
});

test("[009-AC23] [009-AC25] everybody gets an own message, a repeat adds nothing, one failure stops nobody", async () => {
  const [me, a, b, c] = await w.people("me", "a", "b", "c");
  const post = await w.post(me);
  await w.block(c, me);
  const body = { card: { kind: "POST", id: post.id }, accountIds: [a, c, b] };
  const first = await w.ok(me, "POST", "/shares", {
    ...body,
    body: "бин",
    key: "one",
  });
  assert.deepEqual(first.failed, [c]);
  assert.deepEqual(
    first.sent.map((row) => row.accountId),
    [a, b],
  );
  assert.equal(await shares(post.id), 2);
  await w.ok(me, "POST", "/shares", { ...body, body: "бин", key: "one" });
  assert.equal(await shares(post.id), 2);
  const [message] = (await w.chat(a, first.sent[0].conversationId)).messages;
  assert.deepEqual(
    [message.body, message.card.kind, message.card.caption],
    ["бин", "POST", "матни пост"],
  );
  assert.equal((await w.ok(me, "GET", `/posts/${post.id}`)).shareCount, 2);
  // Илова ба Story низ ҳисоб мешавад.
  await w.ok(
    me,
    "POST",
    "/stories",
    { postId: post.id },
    { "idempotency-key": "st" },
  );
  assert.equal(await shares(post.id), 3);

  const many = Array.from({ length: 11 }, (_, i) => `x${i}`);
  for (const bad of [
    { accountIds: [] },
    { accountIds: [a, a] },
    { accountIds: [me] },
    { accountIds: many },
    { key: "" },
    { card: { kind: "REEL", id: post.id } },
  ])
    assert.equal(
      await w.status(me, "POST", "/shares", { ...body, key: "z", ...bad }),
      400,
      JSON.stringify(bad),
    );
});

test("[009-AC26] a card follows the present rights of each reader", async () => {
  const [author, fan, friend] = await w.people("author", "fan", "friend");
  await w.account(author, { visibility: "PRIVATE" });
  const post = await w.post(author);
  assert.equal(
    await w.status(friend, "POST", "/shares", {
      card: { kind: "POST", id: post.id },
      accountIds: [fan],
      key: "no",
    }),
    403,
    "nobody shares what they cannot see",
  );
  await w.follow(fan, author);
  const {
    sent: [{ conversationId }],
  } = await share(fan, { kind: "POST", id: post.id }, [friend]);
  assert.equal((await card(fan, conversationId)).available, true);
  assert.deepEqual(await card(friend, conversationId), {
    kind: "POST",
    available: false,
  });
  await w.follow(friend, author);
  assert.equal((await card(friend, conversationId)).author.id, author);
  await w.db.follow.deleteMany({ where: { followerId: friend } });
  assert.equal((await card(friend, conversationId)).available, false);
  await w.db.post.update({
    where: { id: post.id },
    data: { state: "ARCHIVED" },
  });
  assert.equal((await card(fan, conversationId)).available, false);
});

test("[009-AC27] a profile card has the name and the open posts", async () => {
  const [me, friend, star] = await w.people("me", "friend", "star");
  const post = await w.post(star);
  await w.media(star, { kind: "post-image", postId: post.id, position: 0 });
  const {
    sent: [{ conversationId }],
  } = await share(me, { kind: "PROFILE", id: star }, [friend]);
  const shown = await card(friend, conversationId);
  assert.deepEqual([shown.id, shown.posts.length], [star, 1]);
  await w.account(star, { visibility: "PRIVATE" });
  assert.deepEqual((await card(friend, conversationId)).posts, []);
  await w.block(star, friend);
  assert.deepEqual(await card(friend, conversationId), {
    kind: "PROFILE",
    available: false,
  });
});

test("[009-AC28] a reply to a Story goes to Direct and its card ends with the Story", async () => {
  const [author, fan, stranger] = await w.people("author", "fan", "stranger");
  await w.follow(author, fan);
  const story = await w.story(author);
  const reply = (user, body, clientMessageId = "r") =>
    w.call(user, "POST", `/stories/${story.id}/reply`, {
      body,
      clientMessageId,
    });
  const answer = await reply(fan, "Зебо!");
  assert.equal(answer.status, 201);
  assert.equal((await reply(fan, "Зебо!")).status, 200);
  const { conversationId } = answer.body;
  assert.deepEqual(await w.ids(author), [conversationId]);
  const [message] = (await w.chat(author, conversationId)).messages;
  assert.deepEqual(
    [message.body, message.card.kind, message.card.available],
    ["Зебо!", "STORY", true],
  );
  assert.equal((await reply(fan, " ", "e")).status, 400);
  assert.equal((await reply(author, "ба худ", "o")).status, 403);
  await w.restrict(author, stranger, { blocked: true });
  assert.equal((await reply(stranger, "а", "b")).status, 403);
  await w.expire(story.id);
  assert.equal((await reply(fan, "дер", "l")).status, 403);
  for (const user of [author, fan])
    assert.deepEqual(await card(user, conversationId), {
      kind: "STORY",
      available: false,
    });
});

test("[009-AC33] a report keeps a copy of the message and its file after unsend", async () => {
  const [ali, vali] = await w.people("ali", "vali");
  const id = await w.open(ali, vali);
  const media = await w.media(ali, { kind: "message-image" });
  const message = await w.send(ali, id, "бад", { mediaId: media.id });
  const report = (user, reason = "HATE") =>
    w.code(user, "POST", "/reports", {
      kind: "MESSAGE",
      targetId: message.id,
      reason,
    });
  assert.equal((await report(ali))[0], 400, "own message");
  assert.equal((await report(vali))[0], 201);
  assert.ok((await report(vali))[0] < 300);
  await w.ok(ali, "DELETE", `/messages/${message.id}`);
  const rows = await w.db.report.findMany({
    where: { targetId: message.id },
  });
  assert.equal(rows.length, 1);
  assert.deepEqual(
    [rows[0].snapshot.body, rows[0].snapshot.mediaId, rows[0].reason],
    ["бад", media.id, "HATE"],
  );
  assert.equal(await w.db.media.count({ where: { id: media.id } }), 1);
  assert.equal((await report(vali))[0], 403, "an unsent message is gone");
  assert.equal(
    await w.db.notification.count({ where: { recipientId: ali } }),
    0,
  );
});

test("[009-AC34] one notification per chat rises with new messages, requests and muted kinds give none", async () => {
  const [ali, vali, stranger] = await w.people("ali", "vali", "stranger");
  await w.follow(vali, ali);
  const id = await w.open(ali, vali);
  const list = async (user) =>
    (await w.ok(user, "GET", "/notifications")).notifications;
  await w.send(ali, id, "як");
  const [first] = await list(vali);
  await w.send(ali, id, "ду");
  const rows = await list(vali);
  assert.equal(rows.length, 1);
  assert.deepEqual(
    [rows[0].kind, rows[0].conversationId, rows[0].read],
    ["MESSAGE", id, false],
  );
  assert.ok(new Date(rows[0].createdAt) > new Date(first.createdAt));
  await w.ok(vali, "POST", `/conversations/${id}/seen`);
  assert.equal((await list(vali))[0].read, true);
  const again = await w.send(ali, id, "се");
  assert.equal((await list(vali))[0].read, false);
  await w.ok(ali, "DELETE", `/messages/${again.id}`);
  assert.equal((await list(vali))[0].read, true, "unsend takes it back");

  await w.send(stranger, await w.open(stranger, vali), "дархост");
  assert.equal((await list(vali)).length, 1);

  await w.ok(vali, "PATCH", "/settings", { mutedNotifications: ["MESSAGE"] });
  await w.send(ali, id, "хомӯш");
  assert.equal((await list(vali))[0].read, true);
  const story = await w.story(vali);
  await w.ok(ali, "POST", `/stories/${story.id}/reply`, {
    body: "Зебо",
    clientMessageId: "s",
  });
  const [reply] = await list(vali);
  assert.deepEqual([reply.kind, reply.story.id], ["STORY_REPLY", story.id]);
});
