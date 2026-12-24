import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { makeAccount, startStack } from "../helpers/env.js";

let s;
let ali;
let vali;
let sami;
let zoir;
before(async () => {
  s = await startStack();
  [ali, vali, sami, zoir] = await Promise.all(
    ["c_ali", "c_vali", "c_sami", "c_zoir"].map(
      async (name) => (await makeAccount(s.db, name)).id,
    ),
  );
});
after(() => s?.close());

const makePost = async () =>
  (
    await s.db.post.create({
      data: { authorId: ali, state: "PUBLISHED", publishedAt: new Date() },
    })
  ).id;
const ok = async (...args) => {
  const { status, body } = await s.call(...args);
  assert.ok(status < 300, JSON.stringify(body));
  return body;
};
const send = (user, postId, body, parentId, key) =>
  s.call(
    user,
    "POST",
    "/api/comments",
    { postId, body, parentId },
    key && { "idempotency-key": key },
  );
const write = async (...args) => {
  const { status, body } = await send(...args);
  assert.equal(status, 201, JSON.stringify(body));
  return body;
};
const list = (user, postId, cursor = "") =>
  ok(user, "GET", `/api/comments?postId=${postId}&cursor=${cursor}`);
const replies = (user, id, cursor = "") =>
  ok(user, "GET", `/api/comments/${id}/replies?cursor=${cursor}`);
const count = async (user, id) =>
  (await ok(user, "GET", `/api/posts/${id}`)).commentCount;
const remove = (user, id) => s.call(user, "DELETE", `/api/comments/${id}`);
const manage = (user, id, body) =>
  s.call(user, "PATCH", `/api/comments/${id}`, body);
const settings = (user, id, body) =>
  s.call(user, "PATCH", `/api/posts/${id}`, body);
const restriction = (ownerId, targetId, body) =>
  ok(ownerId, "PATCH", `/api/profiles/${targetId}/restriction`, body);
const answer = ({ status, body: { requestId, ...body } }) => ({ status, body });
const ids = (rows) => rows.map((row) => row.id);

test("[006-AC7] comment keeps its text and lines, counts replies and never reaches the logs", async () => {
  const id = await makePost();
  const text = "Салом 👨‍👩‍👧\n<b>ҷаҳон</b> @c_ali";
  const comment = await write(vali, id, text);
  await write(ali, id, "@c_vali ташаккур", comment.id);
  const { comments, pinned, nextCursor } = await list(sami, id);
  assert.deepEqual([pinned, nextCursor], [[], null]);
  assert.deepEqual(
    [comments.length, comments[0].body, comments[0].replyCount],
    [1, text, 1],
  );
  assert.equal(comments[0].author.username, "c_vali");
  assert.equal(await count(sami, id), 2);
  assert.ok(!s.logs.join("\n").includes("ҷаҳон"));
});

test("[006-AC6] comments come from new to old by pages without repeats", async () => {
  const id = await makePost();
  const createdAt = new Date();
  for (let i = 0; i < 25; i++)
    await s.db.comment.create({
      data: { postId: id, authorId: vali, body: `${i}`, createdAt },
    });
  const newest = await write(sami, id, "охирин");
  const first = await list(vali, id);
  const second = await list(vali, id, first.nextCursor);
  assert.equal(first.comments[0].id, newest.id);
  assert.deepEqual([first.comments.length, second.comments.length], [20, 6]);
  assert.equal(new Set(ids([...first.comments, ...second.comments])).size, 26);
  assert.equal(second.nextCursor, null);
});

test("[006-AC8] empty, invisible and too long comments are refused", async () => {
  const id = await makePost();
  for (const text of ["", " \n\t ", "\u200b\u200d\u3164", undefined, 5, "a\0b"])
    assert.equal((await send(vali, id, text)).status, 400, String(text));
  await write(vali, id, "👍🏽".repeat(2200));
  const long = await send(vali, id, "👍🏽".repeat(2201));
  assert.equal(long.status, 400);
  assert.equal(long.body.fieldErrors.body.code, "TOO_LONG");
  assert.equal(await count(vali, id), 1);
});

test("[006-AC9] the same key gives one comment, no key is refused", async () => {
  const id = await makePost();
  const answers = await Promise.all(
    [1, 2, 3].map(() => write(vali, id, "Салом", undefined, `key-${id}`)),
  );
  assert.equal(new Set(ids(answers)).size, 1);
  assert.equal(await count(vali, id), 1);
  const bare = await fetch(`${s.base}/api/comments`, {
    method: "POST",
    headers: { "x-test-user": vali, "content-type": "application/json" },
    body: JSON.stringify({ postId: id, body: "Салом" }),
  });
  assert.equal(bare.status, 400);
});

test("[006-AC10] a reply to a reply stays under the root, from old to new", async () => {
  const id = await makePost();
  const root = await write(vali, id, "асосӣ");
  const first = await write(sami, id, "@c_vali як", root.id);
  const second = await write(vali, id, "@c_sami ду", first.id);
  assert.equal(second.parentId, root.id);
  const { comments } = await replies(ali, root.id);
  assert.deepEqual(ids(comments), [first.id, second.id]);
  assert.equal((await list(ali, id)).comments.length, 1);
  const other = await makePost();
  assert.equal((await send(vali, other, "бегона", root.id)).status, 403);
  assert.equal((await send(vali, id, "нест", "nothing")).status, 403);
});

test("[006-AC12] one like of a comment per person", async () => {
  const id = await makePost();
  const { id: commentId } = await write(vali, id, "Салом");
  const url = `/api/comments/${commentId}/like`;
  const answers = await Promise.all(
    Array.from({ length: 8 }, () => ok(sami, "PUT", url)),
  );
  for (const body of answers)
    assert.deepEqual(body, { id: commentId, liked: true, likeCount: 1 });
  const seen = async (user) => {
    const [{ liked, likeCount }] = (await list(user, id)).comments;
    return [liked, likeCount];
  };
  assert.deepEqual(await seen(sami), [true, 1]);
  assert.deepEqual(await seen(vali), [false, 1]);
  await ok(sami, "DELETE", url);
  assert.deepEqual(await seen(sami), [false, 0]);
});

test("[006-AC13] [006-AC44] comment is deleted with its replies by its writer or the post author only", async () => {
  const id = await makePost();
  const root = await write(vali, id, "асосӣ");
  for (const user of [ali, sami, vali]) await write(user, id, "ҷавоб", root.id);
  await write(sami, id, "дигар");
  assert.equal(await count(sami, id), 5);
  assert.equal((await remove(sami, root.id)).status, 403);
  assert.deepEqual(
    (await list(sami, id)).comments.map((c) => c.canDelete),
    [true, false],
  );
  assert.equal(await count(sami, id), 5);
  assert.equal((await remove(vali, root.id)).status, 200);
  assert.equal(await count(sami, id), 1);
  const [left] = (await list(ali, id)).comments;
  assert.equal((await remove(ali, left.id)).status, 200);
  assert.equal(await count(sami, id), 0);
});

test("[006-AC15] three pinned comments stand first, a fourth and a reply are refused", async () => {
  const id = await makePost();
  const all = [];
  for (let i = 0; i < 5; i++) all.push(await write(vali, id, `${i}`));
  const reply = await write(sami, id, "ҷавоб", all[0].id);
  assert.equal((await manage(ali, reply.id, { pinned: true })).status, 400);
  await ok(ali, "PATCH", `/api/comments/${all[0].id}`, { pinned: true });
  const answers = await Promise.all(
    all.slice(1).map((c) => manage(ali, c.id, { pinned: true })),
  );
  const refused = answers.filter(({ status }) => status === 409);
  assert.equal(refused.length, 2);
  assert.equal(refused[0].body.code, "COMMENT_PIN_LIMIT");
  const { pinned, comments } = await list(sami, id);
  assert.deepEqual([pinned.length, comments.length], [3, 2]);
  assert.ok(pinned.every((c) => c.pinned));
  await ok(ali, "PATCH", `/api/comments/${all[0].id}`, { pinned: false });
  const back = await list(sami, id);
  assert.equal(back.comments.at(-1).id, all[0].id, "back to its place by time");
});

test("[006-AC16] [006-AC17] comments off closes list, count and writing for everybody, on returns all", async () => {
  const id = await makePost();
  const root = await write(vali, id, "асосӣ");
  await write(sami, id, "ҷавоб", root.id);
  await ok(sami, "PUT", `/api/comments/${root.id}/like`);
  await ok(ali, "PATCH", `/api/comments/${root.id}`, { pinned: true });
  const before = await list(sami, id);
  assert.equal((await settings(ali, id, { commentsOff: true })).status, 200);
  for (const user of [ali, vali]) {
    assert.equal(await count(user, id), null);
    for (const refused of [
      await send(user, id, "нав"),
      await s.call(user, "GET", `/api/comments?postId=${id}`),
      await s.call(user, "GET", `/api/comments/${root.id}/replies`),
      await s.call(user, "PUT", `/api/comments/${root.id}/like`),
    ])
      assert.deepEqual(
        [refused.status, refused.body.code],
        [403, "COMMENTS_OFF"],
      );
  }
  await settings(ali, id, { commentsOff: false });
  assert.deepEqual(await list(sami, id), before);
  assert.equal(before.pinned[0].replyCount, 1);
  assert.equal(await count(sami, id), 2);
});

test("[006-AC18] a restricted person's comment waits, seen only by that person and the post author", async () => {
  const id = await makePost();
  const root = await write(zoir, id, "асосӣ");
  await restriction(ali, vali, { restricted: true });
  const comment = await write(vali, id, "дар интизорӣ");
  const reply = await write(vali, id, "ҷавоб", root.id);
  assert.ok(!("pending" in comment) && !("pending" in reply));
  const seen = async (user) => {
    const { comments } = await list(user, id);
    const answers = (await replies(user, root.id)).comments;
    const main = comments.find((c) => c.id === root.id);
    return [
      ids(comments).includes(comment.id),
      ids(answers).includes(reply.id),
      main.replyCount,
      await count(user, id),
    ];
  };
  assert.deepEqual(await seen(vali), [true, true, 1, 3]);
  assert.deepEqual(await seen(ali), [true, true, 0, 1]);
  for (const user of [sami, zoir])
    assert.deepEqual(await seen(user), [false, false, 0, 1]);
  const mine = (await list(ali, id)).comments;
  assert.equal(mine.find((c) => c.id === comment.id).pending, true);
  assert.equal(mine.find((c) => c.id === root.id).pendingReplyCount, 1);
  assert.ok(!JSON.stringify(await list(vali, id)).includes("pending"));
  assert.equal(
    (await s.call(sami, "PUT", `/api/comments/${comment.id}/like`)).status,
    403,
  );
  for (const user of [vali, sami])
    assert.equal(
      (await manage(user, comment.id, { approved: true })).status,
      403,
    );
  await ok(ali, "PATCH", `/api/comments/${comment.id}`, { approved: true });
  assert.deepEqual(await seen(sami), [true, false, 0, 2]);
  assert.equal((await remove(ali, reply.id)).status, 200);
  assert.deepEqual(await seen(vali), [true, false, 0, 2]);
  await restriction(ali, vali, { restricted: false });
});

test("[006-AC42] without access comments are closed, deleting one's own works", async () => {
  const id = await makePost();
  const mine = await write(vali, id, "Салом");
  await ok(vali, "PUT", `/api/comments/${mine.id}/like`);
  const none = answer(await s.call(vali, "GET", "/api/posts/nothing"));
  await s.db.post.update({ where: { id }, data: { state: "ARCHIVED" } });
  for (const refused of [
    await send(vali, id, "нав"),
    await send(vali, id, "нав", mine.id),
    await s.call(vali, "GET", `/api/comments?postId=${id}`),
    await s.call(vali, "GET", `/api/comments/${mine.id}/replies`),
    await s.call(vali, "PUT", `/api/comments/${mine.id}/like`),
  ])
    assert.deepEqual(answer(refused), none);
  await ok(vali, "DELETE", `/api/comments/${mine.id}/like`);
  assert.equal((await remove(vali, mine.id)).status, 200);
});

test("[006-AC44] a stranger cannot pin, approve or switch comments, nothing changes", async () => {
  const id = await makePost();
  const comment = await write(vali, id, "Салом");
  for (const user of [vali, sami]) {
    for (const body of [{ pinned: true }, { approved: true }, {}])
      assert.equal((await manage(user, comment.id, body)).status, 403);
    for (const body of [{ commentsOff: true }, { likesHidden: true }])
      assert.equal((await settings(user, id, body)).status, 403);
  }
  for (const body of [{}, { pinned: 1 }, { approved: false }, { body: "x" }])
    assert.equal((await manage(ali, comment.id, body)).status, 400);
  const row = await s.db.post.findUnique({ where: { id } });
  assert.deepEqual([row.commentsOff, row.likesHidden], [false, false]);
  assert.equal((await list(sami, id)).pinned.length, 0);
});

test("[006-AC47] blocked people do not see each other's comments under a third person's post", async () => {
  const id = await makePost();
  const root = await write(vali, id, "асосӣ");
  const reply = await write(sami, id, "ҷавоб", root.id);
  await restriction(vali, sami, { blocked: true });
  assert.deepEqual((await list(sami, id)).comments, []);
  assert.equal(await count(sami, id), 0);
  assert.deepEqual((await replies(vali, root.id)).comments, []);
  assert.equal((await list(vali, id)).comments[0].replyCount, 0);
  assert.equal(await count(vali, id), 1);
  for (const [user, commentId] of [
    [sami, root.id],
    [vali, reply.id],
  ]) {
    assert.equal((await send(user, id, "нав", commentId)).status, 403);
    const url = `/api/comments/${commentId}/like`;
    assert.equal((await s.call(user, "PUT", url)).status, 403);
  }
  assert.equal(await count(ali, id), 2);
  await restriction(vali, sami, { blocked: false });
});
