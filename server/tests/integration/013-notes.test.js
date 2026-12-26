import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { createAccountRemoval } from "../../src/services/accountRemoval.js";
import { startStories } from "../helpers/stories.js";

let w;
before(async () => {
  w = await startStories();
});
after(() => w?.s.close());

const save = (user, body = "салом", audience = "FRIENDS") =>
  w.ok(user, "PUT", "/notes", { body, audience });
const seen = async (user) =>
  (await w.ok(user, "GET", "/notes")).notes.map((note) => note.author.id);
const onProfile = async (user, owner) =>
  (await w.ok(user, "GET", `/profiles/${owner}`)).note?.body ?? null;
const reply = (user, id, clientMessageId = "k") =>
  w.call(user, "POST", `/notes/${id}/reply`, {
    body: "ҷавоб",
    clientMessageId,
  });
const friends = async (a, b) => {
  await w.follow(a, b);
  await w.follow(b, a);
};
const none = async (viewer, owner, id) => {
  assert.deepEqual(await seen(viewer), []);
  assert.equal(await onProfile(viewer, owner), null);
  assert.equal((await reply(viewer, id)).status, 403);
};

test("[013-R115] a mutual friend sees the note, a stranger, a one-way follower and a pending friend do not", async () => {
  const [me, friend, fan, idol, waiting, stranger] = await w.people(
    "me",
    "friend",
    "fan",
    "idol",
    "waiting",
    "stranger",
  );
  await friends(me, friend);
  await w.follow(fan, me);
  await w.follow(me, idol);
  await w.follow(me, waiting);
  await w.follow(waiting, me, "PENDING");
  const { id } = await save(me);
  assert.deepEqual(await seen(friend), [me]);
  assert.equal(await onProfile(friend, me), "салом");
  for (const other of [fan, idol, waiting, stranger]) await none(other, me, id);
  const own = await w.ok(me, "GET", "/notes");
  assert.deepEqual([own.own.body, own.notes], ["салом", []]);
  assert.equal(await onProfile(me, me), "салом");
});

test("[013-R115] Close Friends: only the people on the list, not other friends", async () => {
  const [me, close, friend] = await w.people("me", "close", "friend");
  await friends(me, close);
  await friends(me, friend);
  await w.close(me, close);
  const { id } = await save(me, "махфӣ", "CLOSE_FRIENDS");
  assert.deepEqual(await seen(close), [me]);
  await none(friend, me, id);
  await w.db.closeFriend.deleteMany({ where: { ownerId: me } });
  await none(close, me, id);
});

for (const byOwner of [true, false])
  test(`[013-R115] block by the ${byOwner ? "owner" : "viewer"} hides the note and closes the reply`, async () => {
    const [me, friend] = await w.people("me", "friend");
    await friends(me, friend);
    const { id } = await save(me);
    assert.deepEqual(await seen(friend), [me]);
    // Танҳо худи Block санҷида мешавад: обуна мемонад.
    const [ownerId, targetId] = byOwner ? [me, friend] : [friend, me];
    await w.db.restriction.create({
      data: { ownerId, targetId, blocked: true },
    });
    assert.deepEqual(await seen(friend), []);
    assert.equal((await reply(friend, id)).status, 403);
    if (!byOwner) assert.equal(await onProfile(friend, me), null);
    else assert.equal(await w.status(friend, "GET", `/profiles/${me}`), 404);
  });

test("[013-R115] after 24 hours the note is gone for everyone and the row is deleted", async () => {
  const [me, friend] = await w.people("me", "friend");
  await friends(me, friend);
  const note = await save(me);
  assert.equal(new Date(note.expiresAt) - new Date(note.createdAt), 86_400_000);
  await w.db.note.update({
    where: { accountId: me },
    data: { expiresAt: new Date(Date.now() - 1000) },
  });
  await none(friend, me, note.id);
  assert.equal((await w.ok(me, "GET", "/notes")).own, null);
  assert.equal(await onProfile(me, me), null);
  await createAccountRemoval({
    db: w.db,
    storage: w.s.storage,
    now: () => new Date(),
    logger: { error: assert.fail },
  }).sweep();
  assert.equal(await w.db.note.count({ where: { accountId: me } }), 0);
});

test("[013-R115] one note per account: a new one replaces, two at once leave one, the owner deletes", async () => {
  const [me, friend] = await w.people("me", "friend");
  await friends(me, friend);
  const old = await save(me, "якум");
  await Promise.all([save(me, "дуюм"), save(me, "сеюм")]);
  assert.equal(await w.db.note.count({ where: { accountId: me } }), 1);
  assert.equal((await reply(friend, old.id)).status, 403);
  await w.ok(me, "DELETE", "/notes");
  assert.deepEqual(await seen(friend), []);
});

test("[013-R115] text: 60 characters pass, 61, empty and an unknown audience are refused", async () => {
  const [me] = await w.people("me");
  await save(me, "👨‍👩‍👧".repeat(60));
  const put = (body, audience = "FRIENDS") =>
    w.call(me, "PUT", "/notes", { body, audience });
  for (const [body, code] of [
    ["я".repeat(61), "TOO_LONG"],
    ["  \n ", "REQUIRED"],
    [undefined, "REQUIRED"],
    [5, "INVALID"],
  ]) {
    const { status, body: error } = await put(body);
    assert.deepEqual([status, error.fieldErrors.body.code], [400, code]);
  }
  assert.equal((await put("салом", "ALL")).status, 400);
});

test("[013-R115] a reply goes to one Direct conversation, a repeat adds nothing", async () => {
  const [me, friend] = await w.people("me", "friend");
  await friends(me, friend);
  const { id } = await save(me);
  const answers = await Promise.all([
    reply(friend, id, "a"),
    reply(friend, id, "b"),
  ]);
  assert.deepEqual(
    answers.map(({ status }) => status),
    [201, 201],
  );
  assert.equal((await reply(friend, id, "a")).status, 200);
  const chats = await w.db.conversation.findMany({
    where: { participants: { some: { accountId: me } } },
    include: { messages: true, participants: true },
  });
  assert.equal(chats.length, 1);
  assert.equal(chats[0].messages.length, 2);
  const chat = await w.ok(me, "GET", `/conversations/${chats[0].id}`);
  assert.equal(chat.messages[0].body, "ҷавоб");
  assert.equal((await reply(me, id)).status, 403);
});

test("[013-R122] view counts: added by others, sent only to the owner, private and unknown refused", async () => {
  const [me, viewer] = await w.people("me", "viewer");
  const post = await w.post(me);
  const media = await w.media(me, { kind: "reel", mimeType: "video/mp4" });
  const reel = await w.db.reel.create({
    data: { authorId: me, mediaId: media.id, state: "PUBLISHED" },
  });
  const view = (user, kind, id) =>
    w.status(user, "POST", "/views", { kind, id });
  for (const [kind, id] of [
    ["posts", post.id],
    ["reels", reel.id],
  ]) {
    assert.equal(await view(viewer, kind, id), 201);
    assert.equal(await view(viewer, kind, id), 201);
    assert.equal(await view(me, kind, id), 201);
    const read = async (user) =>
      (await w.ok(user, "GET", `/profiles/${me}/content/${kind}`)).items[0];
    assert.equal((await read(me)).viewCount, 2);
    assert.equal("viewCount" in (await read(viewer)), false);
    const single = await w.ok(viewer, "GET", `/${kind}/${id}`);
    assert.equal(JSON.stringify(single).includes("viewCount"), false);
  }
  await w.account(me, { visibility: "PRIVATE" });
  assert.equal(await view(viewer, "posts", post.id), 403);
  assert.equal(await view(viewer, "posts", "unknown"), 403);
  assert.equal(await view(viewer, "constructor", post.id), 400);
});

test("[013-R122] the profile says whether Reposts has something to show", async () => {
  const [me, author, viewer] = await w.people("me", "author", "viewer");
  const has = async (user) =>
    (await w.ok(user, "GET", `/profiles/${me}`)).hasReposts;
  assert.equal(await has(viewer), false);
  const post = await w.post(author);
  await w.ok(me, "POST", "/reposts", { postId: post.id });
  assert.deepEqual([await has(viewer), await has(me)], [true, true]);
  await w.block(viewer, author);
  assert.equal(await has(viewer), false);
});
