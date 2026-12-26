import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { wordFilter } from "../../src/services/hiddenWords.js";
import { startChats } from "../helpers/chats.js";

let w;
before(async () => {
  w = await startChats();
});
after(() => w?.s.close());

const words = async (who) => (await w.ok(who, "GET", "/hidden-words")).words;
const add = (who, ...list) =>
  w.ok(who, "POST", "/hidden-words", { words: list });
const remove = async (who, word) =>
  w.ok(
    who,
    "DELETE",
    `/hidden-words/${(await words(who)).find((row) => row.word === word).id}`,
  );

test("[012-AC36] whole words, any letter case, Tajik, Russian, English, phrases and symbols", () => {
  const cases = [
    ["спам", "Ин СПАМ аст", true],
    ["спам", "антиспам", false],
    ["спам", "спамҳо", false],
    ["қарз", "ҚАРЗ!", true],
    ["ҷанг", "(ҷанг)", true],
    ["win money", "You can  WIN\nmoney now", true],
    ["win money", "win some money", false],
    ["c++", "ман C++ медонам", true],
    ["a.b", "axb", false],
    ["💩", "хуб💩аст", true],
    ["1", "11", false],
    ["ё", "ё", true],
  ];
  for (const [word, text, found] of cases)
    assert.equal(wordFilter([word])(text), found, `${word} / ${text}`);
  assert.equal(wordFilter([])("ҳар чиз"), false);
  assert.equal(wordFilter(["a"])(null), false);
});

test("[012-AC36] the list: up to 100 words of 50 characters, private, without repeats", async () => {
  const [me, other] = await w.people("me", "other");
  await add(me, " Спам ", "спам", "Win  Money");
  assert.deepEqual(
    (await words(me)).map((row) => row.word),
    ["win money", "спам"],
  );
  assert.deepEqual(await words(other), []);
  const post = (list) => w.status(me, "POST", "/hidden-words", { words: list });
  for (const bad of [[], [" "], ["x".repeat(51)], [1], "спам", null])
    assert.equal(await post(bad), 400, JSON.stringify(bad));
  const many = (from, count) =>
    Array.from({ length: count }, (_, i) => `w${from + i}`);
  assert.equal(await post(many(0, 98)), 200);
  assert.equal(await post(["one more"]), 400);
  assert.equal((await words(me)).length, 100, "nothing is saved");
  const id = (await words(me))[0].id;
  await w.ok(other, "DELETE", `/hidden-words/${id}`);
  assert.equal(
    (await words(me)).length,
    100,
    "another account changes nothing",
  );
});

test("[012-AC36] [012-AC37] [012-AC39] a comment with the word is seen by the owner and the writer only", async () => {
  const [owner, writer, reader] = await w.people("owner", "writer", "reader");
  const post = await w.db.post.create({
    data: { authorId: owner, state: "PUBLISHED", publishedAt: new Date() },
  });
  const say = (who, body, parentId) =>
    w.ok(who, "POST", "/comments", { postId: post.id, body, parentId });
  const read = async (who) => {
    const { comments } = await w.ok(who, "GET", `/comments?postId=${post.id}`);
    const { commentCount } = await w.ok(who, "GET", `/posts/${post.id}`);
    return [comments.map((row) => row.body).sort(), commentCount];
  };
  const notes = () =>
    w.db.notification.count({
      where: { recipientId: owner, kind: "COMMENT" },
    });
  await say(writer, "оддӣ");
  assert.equal(await notes(), 1);
  // Шарҳи пешина: баъди илова кардани калима дарҳол пинҳон мешавад.
  await say(writer, "Ин СПАМ аст");
  assert.deepEqual(await read(reader), [["Ин СПАМ аст", "оддӣ"], 2]);
  await add(owner, "спам");
  assert.deepEqual(await read(reader), [["оддӣ"], 1]);
  const both = ["Ин СПАМ аст", "оддӣ"];
  assert.deepEqual((await read(owner))[0], both);
  assert.deepEqual(await read(writer), [both, 2], "the writer sees no change");
  assert.equal((await read(owner))[1], 1, "the owner's number is of others'");

  // Шарҳи нав, ҷавоб ва огоҳинома.
  const before = await notes();
  const made = await say(writer, "боз спам!");
  assert.equal(made.hidden, undefined, "the answer says nothing");
  assert.equal(await notes(), before);
  assert.deepEqual((await read(reader))[1], 1);
  const { comments } = await w.ok(owner, "GET", `/comments?postId=${post.id}`);
  assert.deepEqual(
    comments.map((row) => [row.body, row.hidden]).sort(),
    [
      ["Ин СПАМ аст", true],
      ["боз спам!", true],
      ["оддӣ", false],
    ].sort(),
  );
  const own = await say(owner, "ин спам нест");
  assert.equal(own.hidden, false, "own comments are never hidden");

  await remove(owner, "спам");
  assert.equal((await read(reader))[1], 4);
});

test("[012-AC38] [012-AC39] a request with the word goes to the hidden folder, accepted chats do not", async () => {
  const [me, stranger, plain, friend] = await w.people(
    "me",
    "stranger",
    "plain",
    "friend",
  );
  await w.follow(me, friend);
  await add(me, "спам");
  const chats = {};
  for (const [who, text] of [
    [stranger, "Салом, СПАМ!"],
    [plain, "Салом"],
    [friend, "спам"],
  ]) {
    chats[who] = await w.open(who, me);
    const sent = await w.send(who, chats[who], text);
    assert.equal(sent.flagged, undefined);
  }
  assert.deepEqual(await w.ids(me, "requests"), [chats[plain]]);
  assert.deepEqual(await w.ids(me, "hidden"), [chats[stranger]]);
  assert.deepEqual(await w.ids(me, "chats"), [chats[friend]]);
  const list = await w.list(me, "requests");
  assert.deepEqual([list.requestCount, list.hiddenCount], [1, 1]);
  // Нависанда чатро мисли пештара мебинад.
  assert.deepEqual(await w.ids(stranger, "chats"), [chats[stranger]]);
  assert.deepEqual(await w.texts(stranger, chats[stranger]), ["Салом, СПАМ!"]);

  // Рӯйхат иваз шуд: дархостҳои пешина низ.
  await add(me, "салом");
  assert.deepEqual((await w.ids(me, "hidden")).length, 2);
  await remove(me, "салом");
  await remove(me, "спам");
  assert.deepEqual(await w.ids(me, "hidden"), []);
  assert.deepEqual((await w.ids(me, "requests")).length, 2);
  await add(me, "спам");
  await w.ok(me, "POST", `/conversations/${chats[stranger]}/accept`);
  assert.deepEqual((await w.ids(me, "chats")).length, 2);
  await w.send(stranger, chats[stranger], "боз спам");
  assert.deepEqual(await w.ids(me, "hidden"), []);
});
