import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { makeAccount, openTestDb } from "../helpers/env.js";

let db;
let ali;
let vali;
before(async () => {
  db = await openTestDb();
  ali = (await makeAccount(db, "ali")).id;
  vali = (await makeAccount(db, "vali")).id;
});
after(() => db?.$disconnect());

const makePost = async () =>
  (await db.post.create({ data: { authorId: ali, state: "PUBLISHED" } })).id;
const save = (accountId, postId) =>
  db.save.create({ data: { accountId, postId } });
const collect = (accountId, name) =>
  db.collection.create({ data: { accountId, name } });
const put = (collectionId, accountId, postId) =>
  db.collectionItem.create({ data: { collectionId, accountId, postId } });

// 8 дархости ҳамзамон: як сатр мемонад, боқимонда рад мешаванд.
async function onlyOne(create) {
  const results = await Promise.allSettled(Array.from({ length: 8 }, create));
  const failed = results.filter(({ status }) => status === "rejected");
  assert.equal(failed.length, 7);
  for (const { reason } of failed) assert.equal(reason.code, "P2002");
}

test("[006-AC3] database keeps one like of a post and of a comment per person", async () => {
  const postId = await makePost();
  await onlyOne(() => db.like.create({ data: { postId, accountId: vali } }));
  const { id: commentId } = await db.comment.create({
    data: { postId, authorId: ali, body: "Салом" },
  });
  await onlyOne(() =>
    db.commentLike.create({ data: { commentId, accountId: vali } }),
  );
});

test("[006-AC19] a post that leaves All Posts leaves every collection of that person only", async () => {
  const postId = await makePost();
  for (const id of [ali, vali]) await save(id, postId);
  const [first, second, other] = [
    await collect(vali, "Сафар"),
    await collect(vali, "Хона"),
    await collect(ali, "Сафар"),
  ];
  await put(first.id, vali, postId);
  await put(second.id, vali, postId);
  await put(other.id, ali, postId);
  await db.save.delete({
    where: { accountId_postId: { accountId: vali, postId } },
  });
  const left = await db.collectionItem.findMany({ where: { postId } });
  assert.deepEqual(
    left.map((item) => item.collectionId),
    [other.id],
  );
});

test("[006-AC22] a post is once in a collection, only when saved and only in one's own", async () => {
  const postId = await makePost();
  const mine = await collect(vali, "Китоб");
  await assert.rejects(put(mine.id, vali, postId), { code: "P2003" });
  await onlyOne(() => save(vali, postId));
  await onlyOne(() => put(mine.id, vali, postId));
  await save(ali, postId);
  const theirs = await collect(ali, "Китоб");
  await assert.rejects(put(theirs.id, vali, postId), { code: "P2003" });
});

test("[006-AC23] deleting a collection keeps the post and its save", async () => {
  const postId = await makePost();
  await save(vali, postId);
  const { id } = await collect(vali, "Муваққатӣ");
  await put(id, vali, postId);
  await db.collection.delete({ where: { id } });
  assert.equal(await db.collectionItem.count({ where: { postId } }), 0);
  assert.equal(await db.save.count({ where: { postId } }), 1);
  assert.equal(await db.post.count({ where: { id: postId } }), 1);
});

test("[006-AC25] database keeps one repost per person", async () => {
  const postId = await makePost();
  await onlyOne(() => db.repost.create({ data: { postId, accountId: vali } }));
});
