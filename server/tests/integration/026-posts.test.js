import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { HOUR, startStories } from "../helpers/stories.js";

let w;
before(async () => {
  w = await startStories();
});
after(() => w?.s.close());

// Карусели нашршуда бо чанд акс.
async function carousel(author, count) {
  const post = await w.post(author);
  const ids = [];
  for (let position = 0; position < count; position += 1)
    ids.push(
      (await w.media(author, { kind: "post-image", postId: post.id, position }))
        .id,
    );
  return { id: post.id, ids };
}
const patch = (user, id, body) => w.ok(user, "PATCH", `/posts/${id}`, body);
const read = (user, id) => w.ok(user, "GET", `/posts/${id}`);
const comment = (user, postId, body) =>
  w.ok(
    user,
    "POST",
    "/comments",
    { postId, body },
    { "idempotency-key": `${user}-${body}` },
  );

test("[026-AC1] a slide keeps its own text, an empty text gives the caption back", async () => {
  const [author, reader] = await w.people("slider", "reader");
  const { id, ids } = await carousel(author, 2);
  await patch(author, id, { slideTexts: { [ids[1]]: "слайди дуюм" } });
  assert.deepEqual(
    (await read(reader, id)).media.map((file) => file.text),
    [null, "слайди дуюм"],
  );
  assert.equal(
    await w.status(author, "PATCH", `/posts/${id}`, {
      slideTexts: { [ids[0]]: "я".repeat(501) },
    }),
    400,
  );
  await patch(author, id, { slideTexts: { [ids[1]]: "" } });
  assert.equal((await read(reader, id)).media[1].text, null);
});

test("[026-AC2] the author changes the order and removes a slide, likes stay, the last slide stays", async () => {
  const [author, reader] = await w.people("order", "liker");
  const { id, ids } = await carousel(author, 3);
  await w.ok(reader, "POST", "/likes", { postId: id });
  await comment(reader, id, "зебо");
  const slides = (user, list) =>
    w.status(user, "PUT", `/posts/${id}/slides`, { ids: list });
  assert.equal(await slides(author, [ids[2], ids[0]]), 200);
  const post = await read(reader, id);
  assert.deepEqual(
    post.media.map((file) => file.id),
    [ids[2], ids[0]],
  );
  assert.deepEqual([post.commentCount, post.likeCount], [1, 1]);
  assert.equal(await slides(author, []), 400);
  assert.equal(await slides(author, [ids[1]]), 400);
  assert.equal(await slides(reader, [ids[0]]), 403);
});

test("[026-AC3] the grid cover is saved in percent and the file stays the same", async () => {
  const [author] = await w.people("grid");
  const { id, ids } = await carousel(author, 1);
  const before = await w.db.media.findUnique({ where: { id: ids[0] } });
  assert.deepEqual((await patch(author, id, { grid: { x: 10, y: 90 } })).grid, {
    x: 10,
    y: 90,
  });
  const saved = await w.db.media.findUnique({ where: { id: ids[0] } });
  assert.equal(saved.objectKey, before.objectKey);
  assert.equal(
    await w.status(author, "PATCH", `/posts/${id}`, { grid: { x: 101, y: 0 } }),
    400,
  );
});

test("[026-AC4] [026-AC5] a comment is edited only by its author in 15 minutes and is checked again", async () => {
  const [author, reader, other] = await w.people("host", "writer", "other");
  const { id } = await carousel(author, 1);
  const { id: commentId } = await comment(reader, id, "хато");
  const edit = (user, body) =>
    w.code(user, "PATCH", `/comments/${commentId}`, { body });
  assert.equal((await edit(other, "бегона"))[0], 403);
  const saved = await w.ok(reader, "PATCH", `/comments/${commentId}`, {
    body: "дуруст",
  });
  assert.deepEqual([saved.body, saved.edited], ["дуруст", true]);
  await w.db.hiddenWord.create({ data: { ownerId: author, word: "бад" } });
  await w.ok(reader, "PATCH", `/comments/${commentId}`, { body: "бад" });
  const list = await w.ok(other, "GET", `/comments?postId=${id}`);
  assert.deepEqual(list.comments, []);
  await w.db.comment.update({
    where: { id: commentId },
    data: { createdAt: new Date(Date.now() - 16 * 60_000) },
  });
  assert.deepEqual(await edit(reader, "дер"), [409, "COMMENT_TIME_OVER"]);
});

test("[026-AC6] the author takes the reposts back and forbids new ones without a notice", async () => {
  const [author, fan] = await w.people("owner", "fan");
  const { id } = await carousel(author, 1);
  await w.ok(fan, "POST", "/reposts", { postId: id });
  await patch(author, id, { repostsOff: true });
  assert.equal(await w.db.repost.count({ where: { postId: id } }), 0);
  assert.equal(await w.status(fan, "POST", "/reposts", { postId: id }), 403);
  assert.equal(
    await w.db.notification.count({ where: { recipientId: fan } }),
    0,
  );
});

test("[026-AC7] the row shows only unseen stories that end in less than 3 hours", async () => {
  const [viewer, soon, later] = await w.people("viewer", "soon", "later");
  await w.follow(viewer, soon);
  await w.follow(viewer, later);
  const story = await w.story(soon, { age: 22 * HOUR });
  await w.story(later, { age: HOUR });
  const names = async () =>
    (await w.ok(viewer, "GET", "/stories/ending")).accounts.map(({ id }) => id);
  assert.deepEqual(await names(), [soon]);
  await w.ok(viewer, "PUT", `/stories/${story.id}/view`);
  assert.deepEqual(await names(), []);
});
