import test, { before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { makeAccount, startStack } from "../helpers/env.js";

let s;
let me;
before(async () => {
  s = await startStack();
});
after(() => s?.close());
beforeEach(async () => {
  await s.db.account.deleteMany();
  me = await person("me_viewer");
});

async function person(username, displayName = null, visibility) {
  const { id } = await makeAccount(s.db, username, visibility);
  await s.db.profile.update({
    where: { accountId: id },
    data: { displayName },
  });
  return id;
}
const follow = (followerId, followingId, status = "ACCEPTED") =>
  s.db.follow.create({ data: { followerId, followingId, status } });
const block = (ownerId, targetId) =>
  s.db.restriction.create({ data: { ownerId, targetId, blocked: true } });
let clock = 0;
const makePost = async (authorId, caption, tags = [], data = {}) =>
  (
    await s.db.post.create({
      data: {
        authorId,
        caption,
        state: "PUBLISHED",
        publishedAt: new Date(Date.now() - (clock += 1000)),
        tags: { create: tags.map((tag) => ({ tag })) },
        ...data,
      },
    })
  ).id;
const ok = async (...args) => {
  const { status, body } = await s.call(...args);
  assert.ok([200, 201].includes(status), `${status} ${JSON.stringify(body)}`);
  return body;
};
const find = (q, type = "accounts", cursor = "", user = me) =>
  ok(
    user,
    "GET",
    `/api/search?q=${encodeURIComponent(q)}&type=${type}&cursor=${cursor}`,
  );
const names = async (q) => (await find(q)).accounts.map((a) => a.username);
const history = async (user = me) =>
  (await ok(user, "GET", "/api/search/history")).history;
const remember = (kind, target, user = me) =>
  s.call(user, "POST", "/api/search/history", { kind, target });

test("[007-AC19] part of a username or of a full name finds the account", async () => {
  await person("safar_99", "Сафар Назаров");
  assert.deepEqual(await names("afar_9"), ["safar_99"]);
  assert.deepEqual(await names("НАЗАР"), ["safar_99"]);
  assert.deepEqual(await names("@safar"), ["safar_99"]);
  // _ ва % ҳарфи оддианд.
  assert.deepEqual(await names("%"), []);
  assert.deepEqual(await names("s_far"), []);
});

test("[007-AC23] three spellings find one profile, the exact one stands first", async () => {
  await person("p_one", "Муҳаммадҷон");
  for (const q of ["Муҳаммадҷон", "Мухаммадчон", "Muhammadjon", "МУҲАММАДҶОН"])
    assert.deepEqual(await names(q), ["p_one"], q);
  await person("a_two", "Мухаммадчон");
  assert.deepEqual(await names("Муҳаммадҷон"), ["p_one", "a_two"]);
  assert.deepEqual(await names("Мухаммадчон"), ["a_two", "p_one"]);
  const [{ displayName }] = (await find("Muhammadjon")).accounts.filter(
    (a) => a.username === "p_one",
  );
  assert.equal(displayName, "Муҳаммадҷон");
  await person("jamshed", "Ҷамшед Ғафуров");
  for (const q of ["Джамшед", "Jamshed", "гафуров", "Ghafurov"])
    assert.deepEqual(await names(q), ["jamshed"], q);
});

test("[007-AC22] order: exact, prefix, followed, mutual, full name, followers", async () => {
  const friend = await person("zfriend");
  await follow(me, friend);
  await person("ali");
  await person("alijon");
  const followed = await person("x_ali_followed");
  await follow(me, followed);
  const mutual = await person("x_ali_mutual");
  await follow(friend, mutual);
  await person("x_ali_named", "Ali");
  const popular = await person("x_ali_popular");
  for (const n of [1, 2]) await follow(await person(`fan${n}`), popular);
  await person("x_ali_plain");
  assert.deepEqual(await names("ali"), [
    "ali",
    "alijon",
    "x_ali_followed",
    "x_ali_mutual",
    "x_ali_named",
    "x_ali_popular",
    "x_ali_plain",
  ]);
});

test("[007-AC21] followers, mutual friends and the follow state", async () => {
  const friend = await person("friend_one");
  const open = await person("target_open");
  const closed = await person("target_closed", null, "PRIVATE");
  await follow(me, friend);
  await follow(friend, open);
  await follow(friend, closed);
  await follow(me, closed, "PENDING");
  const { accounts } = await find("target");
  const pick = (username) => {
    const a = accounts.find((row) => row.username === username);
    return [a.followerCount, a.mutualCount, a.mutuals, a.followStatus, a.isMe];
  };
  assert.deepEqual(pick("target_open"), [1, 1, ["friend_one"], null, false]);
  assert.deepEqual(pick("target_closed"), [1, 0, [], "PENDING", false]);
  assert.equal((await find("me_viewer")).accounts[0].isMe, true);
  assert.doesNotMatch(JSON.stringify(accounts), /example\.test|HASH/);
});

test("[007-AC27] block from either side and hidden accounts never appear", async () => {
  const a = await person("secret_a");
  const b = await person("secret_b");
  const c = await person("secret_c");
  const d = await person("secret_d", null, "PRIVATE");
  for (const id of [a, b, c, d]) await makePost(id, "Secret", ["secret"]);
  assert.equal((await find("secret", "tags")).tags[0].postCount, 3);
  for (const id of [a, b, c])
    assert.equal((await remember("ACCOUNT", id)).status, 201);
  await block(me, a);
  await block(b, me);
  await s.db.account.update({ where: { id: c }, data: { state: "DELETING" } });
  const top = await find("secret", "top");
  assert.deepEqual(
    top.accounts.map((x) => x.username),
    ["secret_d"],
  );
  assert.deepEqual([top.posts, top.tags], [[], []]);
  assert.deepEqual((await find("secret", "posts")).posts, []);
  const page = await ok(me, "GET", "/api/search/tags/secret");
  assert.deepEqual([page.postCount, page.posts], [0, []]);
  assert.deepEqual(await history(), []);
  assert.equal((await remember("ACCOUNT", a)).status, 403);
  await follow(me, d);
  assert.equal((await find("secret", "posts")).posts.length, 1);
});

test("[007-AC19] posts are found by caption, in any letter case", async () => {
  const author = await person("writer");
  const id = await makePost(author, "Кӯҳҳои ҲИСОР 100%");
  await makePost(author, "Дигар");
  await makePost(author, "ҳисор дар бойгонӣ", [], { state: "ARCHIVED" });
  for (const q of ["ҳисор", "КӮҲҲОИ", "100%"])
    assert.deepEqual(
      (await find(q, "posts")).posts.map((post) => post.id),
      [id],
      q,
    );
  assert.deepEqual((await find("1%0", "posts")).posts, []);
  const bad = await s.call(me, "GET", "/api/search?q=a&type=nothing");
  assert.equal(bad.status, 400);
  for (const q of ["", "%20%20", "a".repeat(101)])
    assert.equal((await s.call(me, "GET", `/api/search?q=${q}`)).status, 400);
});

test("[007-AC26] a tag page counts only what the viewer can open", async () => {
  const open = await person("tag_open");
  const closed = await person("tag_closed", null, "PRIVATE");
  const seen = await makePost(open, "#Tajikistan", ["tajikistan"]);
  await makePost(closed, "#tajikistan", ["tajikistan"]);
  await makePost(open, "#tajikistan2026", ["tajikistan2026"]);
  const page = await ok(me, "GET", "/api/search/tags/TAJIKISTAN");
  assert.equal(page.tag, "tajikistan");
  assert.equal(page.postCount, 1);
  assert.deepEqual(
    page.posts.map((post) => post.id),
    [seen],
  );
  assert.deepEqual((await find("#tajikistan", "tags")).tags, [
    { tag: "tajikistan", postCount: 1 },
    { tag: "tajikistan2026", postCount: 1 },
  ]);
  assert.equal((await s.call(me, "GET", "/api/search/tags/a%20b")).status, 400);
});

test("[007-AC26] editing the caption moves the post between tags", async () => {
  const id = await makePost(me, null);
  const tags = async () =>
    (await s.db.postTag.findMany({ where: { postId: id } }))
      .map((row) => row.tag)
      .sort();
  const edit = (caption) => ok(me, "PATCH", `/api/posts/${id}`, { caption });
  await edit(`#Кӯҳ #кӯҳ #баҳор a#не #${"ҳ".repeat(500)}`);
  assert.deepEqual(await tags(), ["баҳор", "кӯҳ"]);
  await edit("бе ҳештег");
  assert.deepEqual(await tags(), []);
});

test("[007-AC29] long lists come by pages without repeats", async () => {
  for (let i = 0; i < 25; i += 1) await person(`many_${i}`);
  const first = await find("many");
  const second = await find("many", "accounts", first.nextCursor);
  const all = [...first.accounts, ...second.accounts].map((a) => a.id);
  assert.equal(first.accounts.length, 20);
  assert.equal(new Set(all).size, 25);
  assert.equal(second.nextCursor, null);
  const author = await person("poster");
  for (let i = 0; i < 26; i += 1)
    await makePost(author, "many", ["many", `many${i}`]);
  const posts = await find("many", "posts");
  const rest = await find("many", "posts", posts.nextCursor);
  assert.equal(
    new Set([...posts.posts, ...rest.posts].map((post) => post.id)).size,
    26,
  );
  const tags = await find("many", "tags");
  const more = await find("many", "tags", tags.nextCursor);
  assert.equal(tags.tags[0].tag, "many");
  assert.equal(
    new Set([...tags.tags, ...more.tags].map((row) => row.tag)).size,
    27,
  );
});

test("[007-AC24] an opened result goes to the top once, the text is not kept", async () => {
  const a = await person("hist_a");
  const post = await makePost(a, "Тавсиф");
  await find("hist");
  assert.deepEqual(await history(), []);
  for (const [kind, target] of [
    ["ACCOUNT", a],
    ["TAG", "Сафар"],
    ["POST", post],
    ["ACCOUNT", a],
  ])
    assert.equal((await remember(kind, target)).status, 201);
  const rows = await history();
  assert.deepEqual(
    rows.map((row) => row.kind),
    ["ACCOUNT", "POST", "TAG"],
  );
  assert.equal(rows[2].tag, "сафар");
  for (const [kind, target] of [
    ["TEXT", "a"],
    ["ACCOUNT", undefined],
    ["TAG", "a b"],
  ])
    assert.equal((await remember(kind, target)).status, 400);
});

test("[007-AC25] [007-AC28] removal touches only one's own history", async () => {
  const other = await person("hist_other");
  for (const tag of ["як", "ду"]) await remember("TAG", tag);
  await remember("TAG", "бегона", other);
  const [{ id: foreign }] = await history(other);
  const path = `/api/search/history/${foreign}`;
  assert.equal((await s.call(me, "DELETE", path)).status, 403);
  const [last] = await history();
  await ok(me, "DELETE", `/api/search/history/${last.id}`);
  assert.deepEqual(
    (await history()).map((row) => row.tag),
    ["як"],
  );
  await ok(me, "DELETE", "/api/search/history");
  assert.deepEqual(await history(), []);
  assert.equal((await history(other)).length, 1);
  assert.equal((await s.call(null, "GET", "/api/search/history")).status, 401);
});

test("[007-AC28] search tells nobody and leaves no text in the logs", async () => {
  await person("quiet_person");
  await find("quiet_pers", "top");
  assert.equal(await s.db.notification.count(), 0);
  assert.doesNotMatch(s.logs.join("\n"), /quiet_pers/);
});
