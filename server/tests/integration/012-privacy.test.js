import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { startReels } from "../helpers/reels.js";

let w;
before(async () => {
  w = await startReels();
});
after(() => w?.close());

let n = 0;
const person = (visibility) => w.person(`privacy${++n}`, visibility);
// Ҳар ҷое, ки тавсия медиҳад. Маводи тест мавзӯи FOOD дорад.
const LISTS = [
  ["/feed?variant=for-you", "posts"],
  ["/explore", "posts"],
  ["/explore?filter=trending", "posts"],
  ["/explore?filter=reels", "posts"],
  ["/explore?filter=FOOD", "posts"],
  ["/reels?tab=for-you", "reels"],
];
const idsIn = async (who, [url, key]) =>
  (await w.all(who, url, key)).map((item) => item.id);
const makePair = async (author, data = {}) => [
  await w.post(author, { topics: ["FOOD"], ...data }),
  await w.reel(author, { topics: ["FOOD"], ...data }),
];

// Чӣ манъ аст → чӣ тавр маводи пештар дастрасро манъ мекунад.
const BANS = {
  "a Private author, even for an accepted follower": async (who, author) => {
    await w.follow(who, author);
    await w.db.account.update({
      where: { id: author.id },
      data: { visibility: "PRIVATE" },
    });
  },
  "an archived post": (who, author) =>
    w.db.post.updateMany({
      where: { authorId: author.id },
      data: { state: "ARCHIVED" },
    }),
  "a deleted post": (who, author) =>
    w.db.post.deleteMany({ where: { authorId: author.id } }),
  "a post hidden by the viewer": async (who, author, items) => {
    for (const { id } of items) await w.api(who, "PUT", `/hidden-posts/${id}`);
  },
  "Not Interested": async (who, author, items) => {
    for (const { id } of items)
      await w.api(who, "PUT", `/posts/${id}/preference`, {
        kind: "NOT_INTERESTED",
      });
  },
  "Don't suggest": (who, author) =>
    w.api(who, "DELETE", `/profiles/${author.id}/suggestions`),
  "a muted author": (who, author) =>
    w.api(who, "PATCH", `/profiles/${author.id}/restriction`, {
      mutedPosts: true,
    }),
  "a blocked author": (who, author) =>
    w.api(who, "PATCH", `/profiles/${author.id}/restriction`, {
      blocked: true,
    }),
  "an author who blocked the viewer": (who, author) =>
    w.api(author, "PATCH", `/profiles/${who.id}/restriction`, {
      blocked: true,
    }),
  "a deactivated author": (who, author) =>
    w.db.account.update({
      where: { id: author.id },
      data: { state: "DEACTIVATED" },
    }),
};

test("[012-AC40] [012-AC31] nothing forbidden comes into any filter of Home, Explore and Reels", async () => {
  for (const [name, ban] of Object.entries(BANS)) {
    await w.db.post.deleteMany();
    const [who, author, other] = [
      await person(),
      await person(),
      await person(),
    ];
    const items = await makePair(author);
    const open = await makePair(other);
    const forbidden = items.map(({ id }) => id);
    for (const list of LISTS) {
      const ids = await idsIn(who, list);
      assert.ok(
        forbidden.some((id) => ids.includes(id)),
        `${name}: ${list[0]} shows it before`,
      );
    }
    await ban(who, author, items);
    for (const list of LISTS) {
      const ids = await idsIn(who, list);
      const left = forbidden.filter((id) => ids.includes(id));
      // Нашри обунаи Private дар қисми обунаҳои Home меистад (012-AC2), на дар тавсия.
      const followed =
        name.startsWith("a Private") &&
        list[0].includes("for-you") &&
        list[1] === "posts";
      assert.deepEqual(left.length, followed ? 2 : 0, `${name}: ${list[0]}`);
      assert.ok(
        open.some(({ id }) => ids.includes(id)),
        `${name}: others stay in ${list[0]}`,
      );
    }
  }
});

test("[012-AC2] [012-AC40] a seen post of a Private follow leaves Home, because it is never recommended", async () => {
  await w.db.post.deleteMany();
  const [who, author] = [await person(), await person("PRIVATE")];
  await w.follow(who, author);
  const post = await w.post(author);
  assert.deepEqual(await idsIn(who, LISTS[0]), [post.id]);
  await w.api(who, "POST", `/posts/${post.id}/views`, {}, 201);
  assert.deepEqual(await idsIn(who, LISTS[0]), []);
  assert.deepEqual(await idsIn(who, ["/feed?variant=following", "posts"]), [
    post.id,
  ]);
});

test("[012-AC40] a Remix whose original closed is not recommended", async () => {
  await w.db.post.deleteMany();
  const [who, author, fan] = [await person(), await person(), await person()];
  const original = await w.reel(author, { topics: ["FOOD"], inFeed: true });
  const remix = await w.reel(fan, {
    topics: ["FOOD"],
    remixOfId: original.id,
  });
  for (const list of LISTS)
    assert.ok((await idsIn(who, list)).includes(remix.id), list[0]);
  await w.db.account.update({
    where: { id: author.id },
    data: { visibility: "PRIVATE" },
  });
  for (const list of LISTS)
    assert.deepEqual(await idsIn(who, list), [], list[0]);
});

test("[012-AC40] permission is checked again for every page of a ready list", async () => {
  await w.db.post.deleteMany();
  const [who, author, other] = [await person(), await person(), await person()];
  for (let i = 0; i < 20; i++) await w.reel(author, { topics: ["FOOD"] });
  for (let i = 0; i < 20; i++) await w.reel(other, { topics: ["FOOD"] });
  for (const [url, key] of LISTS) {
    const join = url.includes("?") ? "&" : "?";
    const first = await w.api(who, "GET", url);
    assert.ok(first.nextCursor, url);
    await w.db.account.update({
      where: { id: author.id },
      data: { visibility: "PRIVATE" },
    });
    let cursor = first.nextCursor;
    while (cursor) {
      const page = await w.api(who, "GET", `${url}${join}cursor=${cursor}`);
      assert.ok(
        page[key].every((item) => item.authorId === other.id),
        url,
      );
      cursor = page.nextCursor;
    }
    await w.db.account.update({
      where: { id: author.id },
      data: { visibility: "PUBLIC" },
    });
  }
});

test("[012-AC42] a list belongs to one account and one filter", async () => {
  const [ali, vali] = [await person(), await person()];
  const { nextCursor } = await w.api(ali, "GET", "/explore?filter=FOOD");
  const read = async (who, filter) =>
    (
      await w.api(who, "GET", `/explore?filter=${filter}&cursor=${nextCursor}`)
    ).nextCursor?.split(".")[0];
  const key = nextCursor.split(".")[0];
  assert.equal(await read(ali, "FOOD"), key);
  assert.notEqual(await read(ali, "trending"), key);
  assert.notEqual(await read(vali, "FOOD"), key);
  assert.equal(await w.status(ali, "GET", "/explore?cursor=x"), 400);
  assert.equal(await w.status(ali, "GET", "/explore?filter=x"), 400);
  assert.equal(await w.status(ali, "GET", "/feed?variant=x"), 400);
});
