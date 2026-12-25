import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { makeAccount, startStack } from "../helpers/env.js";

let s;
let ali;
let vali;
let sami;
before(async () => {
  s = await startStack();
  [ali, vali, sami] = await Promise.all(
    ["s_ali", "s_vali", "s_sami"].map(
      async (name) => (await makeAccount(s.db, name)).id,
    ),
  );
});
after(() => s?.close());

const makePost = async (data = {}) =>
  (
    await s.db.post.create({
      data: {
        authorId: ali,
        state: "PUBLISHED",
        publishedAt: new Date(),
        ...data,
      },
    })
  ).id;
const ok = async (...args) => {
  const { status, body } = await s.call(...args);
  assert.ok(status < 300, JSON.stringify(body));
  return body;
};
const answer = ({ status, body: { requestId, ...body } }) => ({ status, body });
const nothing = async (user) =>
  answer(await s.call(user, "GET", "/api/posts/nothing"));
const visibility = (value) =>
  s.db.account.update({ where: { id: ali }, data: { visibility: value } });
const setState = (id, state) =>
  s.db.post.update({ where: { id }, data: { state } });
const block = (ownerId, targetId, blocked) =>
  ok(ownerId, "PATCH", `/api/profiles/${targetId}/restriction`, { blocked });
const save = (user, postId) => s.call(user, "POST", "/api/saves", { postId });
const unsave = (user, postId) => ok(user, "DELETE", `/api/saves/${postId}`);
const saves = (user, query = "") => ok(user, "GET", `/api/saves?${query}`);
const saved = async (user, query) =>
  (await saves(user, query)).items.map((item) => item.postId);
const collect = (user, name) =>
  s.call(user, "POST", "/api/collections", { name });
const put = (user, id, postId) =>
  s.call(user, "PUT", `/api/collections/${id}/posts/${postId}`);
const collections = async (user, postId = "") =>
  (await ok(user, "GET", `/api/collections?postId=${postId}`)).collections;

test("[006-AC19] save is kept, and leaving All Posts empties the collections", async () => {
  const id = await makePost();
  for (let i = 0; i < 2; i++)
    assert.deepEqual((await save(vali, id)).body, { postId: id, saved: true });
  assert.deepEqual(await saved(vali), [id]);
  assert.equal((await ok(vali, "GET", `/api/posts/${id}`)).viewer.saved, true);
  const { body: collection } = await collect(vali, "Сафар");
  await put(vali, collection.id, id);
  await unsave(vali, id);
  assert.deepEqual(await saved(vali), []);
  assert.deepEqual(await saved(vali, `collectionId=${collection.id}`), []);
});

test("[006-AC20] saved posts go from the last saved, by pages without repeats", async () => {
  const all = [];
  const createdAt = new Date(Date.now() - 1000);
  for (let i = 0; i < 26; i++) {
    all.push(await makePost());
    await s.db.save.create({
      data: { postId: all[i], accountId: sami, createdAt },
    });
  }
  const last = await makePost();
  await save(sami, last);
  const first = await saves(sami);
  const second = await saves(sami, `cursor=${first.nextCursor}`);
  assert.equal(first.items[0].postId, last);
  assert.deepEqual([first.items.length, second.items.length], [24, 3]);
  assert.equal(second.nextCursor, null);
  assert.deepEqual(
    [...first.items, ...second.items].map((item) => item.postId).sort(),
    [...all, last].sort(),
  );
});

test("[006-AC21] collection name has 1 to 50 characters", async () => {
  for (const name of [undefined, "", "  \n", "\u200b", 7, "😀".repeat(51)]) {
    const { status, body } = await collect(vali, name);
    assert.equal(status, 400, String(name));
    assert.ok(body.fieldErrors.name);
  }
  const { id } = (await collect(vali, "я")).body;
  const url = `/api/collections/${id}`;
  const long = "😀".repeat(50);
  assert.equal((await ok(vali, "PATCH", url, { name: long })).name, long);
  assert.equal((await s.call(vali, "PATCH", url, { name: " " })).status, 400);
  assert.equal(
    (await collections(vali)).find((one) => one.id === id).name,
    long,
  );
});

test("[006-AC22] [006-AC23] a post is in several collections, All Posts keeps it", async () => {
  const id = await makePost();
  const [one, two] = [
    (await collect(vali, "Як")).body,
    (await collect(vali, "Ду")).body,
  ];
  for (const { id: collectionId } of [one, one, two])
    assert.equal((await put(vali, collectionId, id)).status, 200);
  assert.deepEqual(await saved(vali), [id]);
  const state = async () =>
    (await collections(vali, id))
      .filter(({ name }) => ["Як", "Ду"].includes(name))
      .map(({ name, count, hasPost }) => [name, count, hasPost]);
  assert.deepEqual(await state(), [
    ["Ду", 1, true],
    ["Як", 1, true],
  ]);
  await ok(vali, "DELETE", `/api/collections/${one.id}/posts/${id}`);
  assert.deepEqual(await state(), [
    ["Ду", 1, true],
    ["Як", 0, false],
  ]);
  await ok(vali, "DELETE", `/api/collections/${two.id}`);
  assert.deepEqual(await saved(vali), [id]);
  assert.equal((await s.call(vali, "GET", `/api/posts/${id}`)).status, 200);
});

test("[006-AC24] nobody else learns about saves and collections", async () => {
  const id = await makePost();
  await save(vali, id);
  const { id: collectionId } = (await collect(vali, "Махфӣ")).body;
  await put(vali, collectionId, id);
  for (const user of [ali, sami]) {
    const none = await nothing(user);
    for (const refused of [
      await s.call(user, "GET", `/api/saves?collectionId=${collectionId}`),
      await s.call(user, "PATCH", `/api/collections/${collectionId}`, {
        name: "x",
      }),
      await put(user, collectionId, id),
      await s.call(
        user,
        "DELETE",
        `/api/collections/${collectionId}/posts/${id}`,
      ),
      await s.call(user, "DELETE", `/api/collections/${collectionId}`),
    ])
      assert.deepEqual(answer(refused), none);
    assert.ok(!(await saved(user)).includes(id));
    assert.deepEqual(await collections(user), []);
  }
  const post = await ok(ali, "GET", `/api/posts/${id}`);
  assert.ok(!Object.keys(post).some((key) => /save/i.test(key)));
  assert.equal(post.viewer.saved, false);
  assert.deepEqual(await saved(vali, `collectionId=${collectionId}`), [id]);
});

test("[006-AC42] [006-AC43] a lost post shows nothing, can be removed and comes back", async () => {
  const id = await makePost({ caption: "махфӣ" });
  const gone = await makePost();
  await save(vali, id);
  await save(vali, gone);
  const item = async () =>
    (await saves(vali)).items.find((one) => one.postId === id);
  assert.equal((await item()).post.caption, "махфӣ");
  await visibility("PRIVATE");
  assert.equal((await item()).post, null);
  assert.deepEqual(answer(await save(vali, id)), await nothing(vali));
  await visibility("PUBLIC");
  await setState(id, "ARCHIVED");
  assert.equal((await item()).post, null);
  await setState(id, "PUBLISHED");
  await block(ali, vali, true);
  assert.equal((await item()).post, null);
  await block(ali, vali, false);
  assert.equal((await item()).post.id, id);
  await ok(ali, "DELETE", `/api/posts/${gone}`);
  assert.ok(!(await saved(vali)).includes(gone));
  await setState(id, "ARCHIVED");
  await unsave(vali, id);
  assert.equal(await item(), undefined);
});
