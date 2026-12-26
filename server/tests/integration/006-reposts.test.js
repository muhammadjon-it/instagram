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
    ["r_ali", "r_vali", "r_sami"].map(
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
const repost = (user, postId, note) =>
  s.call(user, "POST", "/api/reposts", { postId, note });
const cancel = (user, postId) => ok(user, "DELETE", `/api/reposts/${postId}`);
const list = (user, accountId, cursor = "") =>
  s.call(user, "GET", `/api/reposts?accountId=${accountId}&cursor=${cursor}`);
const listed = async (user, accountId) =>
  (await list(user, accountId)).body.reposts.map((row) => row.post.id);

test("[006-AC25] [006-AC26] one repost per person with a note up to 60 characters", async () => {
  const id = await makePost();
  const note = "😀".repeat(60);
  const long = await repost(vali, id, `${note}!`);
  assert.deepEqual(
    [long.status, long.body.fieldErrors.note.code],
    [400, "TOO_LONG"],
  );
  const answers = await Promise.all(
    Array.from({ length: 8 }, () => repost(vali, id, note)),
  );
  for (const { status, body } of answers)
    assert.deepEqual([status, body.repostCount], [200, 1]);
  assert.equal((await repost(sami, id)).body.repostCount, 2);
  const post = await ok(vali, "GET", `/api/posts/${id}`);
  assert.deepEqual([post.viewer.reposted, post.repostCount], [true, 2]);
  assert.equal(post.viewer.repostNote, note);
  // Бе note фикри пештара мемонад, матни холӣ онро мебардорад.
  assert.equal((await repost(vali, id)).body.note, note);
  assert.equal((await repost(vali, id, "")).body.note, null);
  await cancel(vali, id);
  const after = await ok(vali, "GET", `/api/posts/${id}`);
  assert.deepEqual([after.viewer.reposted, after.repostCount], [false, 1]);
  assert.deepEqual(await listed(sami, vali), []);
});

test("[006-AC27] a private author's post cannot be reposted, even by a follower", async () => {
  const id = await makePost();
  await s.db.follow.create({ data: { followerId: vali, followingId: ali } });
  await visibility("PRIVATE");
  const post = await ok(vali, "GET", `/api/posts/${id}`);
  assert.equal(post.canRepost, false);
  assert.equal((await repost(vali, id)).status, 403);
  assert.deepEqual(answer(await repost(sami, id)), await nothing(sami));
  await visibility("PUBLIC");
  assert.equal(await s.db.repost.count({ where: { postId: id } }), 0);
});

test("[006-AC28] [006-AC47] a repost disappears with its post and returns with it", async () => {
  const id = await makePost();
  await repost(vali, id);
  const shown = async (expected, name) => {
    for (const user of [vali, sami, ali])
      assert.equal((await listed(user, vali)).includes(id), expected, name);
  };
  await shown(true, "start");
  await setState(id, "ARCHIVED");
  await shown(false, "archived");
  await setState(id, "PUBLISHED");
  await shown(true, "restored");
  await visibility("PRIVATE");
  await shown(false, "private");
  await visibility("PUBLIC");
  await shown(true, "public");
  await block(ali, sami, true);
  assert.deepEqual(await listed(sami, vali), []);
  assert.deepEqual(answer(await repost(sami, id)), await nothing(sami));
  await block(ali, sami, false);
  await ok(ali, "DELETE", `/api/posts/${id}`);
  await shown(false, "deleted");
});

test("[006-AC29] reposts come with note and first author from new to old, private lists are closed", async () => {
  const { id: owner } = await makeAccount(s.db, "r_owner");
  const createdAt = new Date(Date.now() - 1000);
  for (let i = 0; i < 25; i++)
    await s.db.repost.create({
      data: { postId: await makePost(), accountId: owner, createdAt },
    });
  const last = await makePost();
  await repost(owner, last, "нигаред");
  const first = (await list(sami, owner)).body;
  const second = (await list(sami, owner, first.nextCursor)).body;
  assert.deepEqual([first.reposts.length, second.reposts.length], [24, 2]);
  const [{ note, post }] = first.reposts;
  assert.deepEqual(
    [note, post.id, post.author.username],
    ["нигаред", last, "r_ali"],
  );
  const ids = [...first.reposts, ...second.reposts].map((row) => row.post.id);
  assert.equal(new Set(ids).size, 26);
  await s.db.account.update({
    where: { id: owner },
    data: { visibility: "PRIVATE" },
  });
  assert.equal((await list(sami, owner)).status, 403);
  assert.equal((await list(owner, owner)).status, 200);
});
