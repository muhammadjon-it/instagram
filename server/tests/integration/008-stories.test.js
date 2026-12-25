import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { access } from "node:fs/promises";
import { makeImage } from "../helpers/env.js";
import {
  DAY,
  POLL,
  QUESTION,
  SLIDER,
  startStories,
} from "../helpers/stories.js";

let w;
let image;
before(async () => {
  w = await startStories();
  image = await makeImage(300, 200);
});
after(() => w?.s.close());

const upload = async (user) =>
  (await w.s.upload(user, "story", "image/jpeg", image)).id;
const create = (user, body, key = crypto.randomUUID()) =>
  w.call(user, "POST", "/stories", body, { "idempotency-key": key });
const answer = (user, story, index, body, key = crypto.randomUUID()) =>
  w.call(
    user,
    "POST",
    `/stories/${story.id}/elements/${story.elements[index].id}/answers`,
    body,
    { "idempotency-key": key },
  );
const at = { x: 0.5, y: 0.5 };

test("[008-AC4] [008-AC32] only the author sees a story in processing, 24 hours start when it is ready", async () => {
  const [author, viewer] = await w.people("a", "b");
  const mediaId = await upload(author);
  const key = crypto.randomUUID();
  const [one, two] = await Promise.all([
    create(author, { mediaId }, key),
    create(author, { mediaId }, key),
  ]);
  assert.deepEqual([one.status, two.status], [201, 201]);
  assert.equal(one.body.id, two.body.id);
  await w.s.pipeline.idle();
  assert.equal(await w.db.story.count({ where: { authorId: author } }), 1);
  const story = await w.ok(viewer, "GET", `/stories/${one.body.id}`);
  assert.equal(story.state, "PUBLISHED");
  const row = await w.db.story.findUnique({ where: { id: story.id } });
  assert.equal(row.expiresAt - row.publishedAt, DAY);
  assert.deepEqual(await w.code(author, "POST", "/stories", { mediaId }), [
    409,
    "CONFLICT",
  ]);
});

test("[008-AC5] a failed story is only for its author, Retry publishes it", async () => {
  const [author, viewer] = await w.people("a", "b");
  const media = await w.media(author, { state: "FAILED" });
  const { id } = await w.story(author, {
    mediaId: media.id,
    state: "FAILED",
    publishedAt: null,
  });
  assert.equal(await w.status(viewer, "GET", `/stories/${id}`), 403);
  const pending = async (user) =>
    (await w.ok(user, "GET", "/stories/pending")).stories.map((s) => s.id);
  assert.deepEqual(await pending(author), [id]);
  assert.deepEqual(await pending(viewer), []);
  await w.ok(author, "POST", `/uploads/${media.id}/retry`);
  await w.s.pipeline.idle();
  // Файли санҷиш акс нест: боз ноком мешавад, вале Story аз даст намеравад.
  assert.deepEqual(await pending(author), [id]);
  const { objectKey } = await w.s.storage.put({ bytes: image });
  await w.db.media.update({ where: { id: media.id }, data: { objectKey } });
  await w.ok(author, "POST", `/uploads/${media.id}/retry`);
  await w.s.pipeline.idle();
  assert.equal(await w.status(viewer, "GET", `/stories/${id}`), 200);
});

test("[008-AC3] the server checks the type, the size and the duration", async () => {
  const [author] = await w.people("a");
  const init = (body) =>
    w.code(author, "POST", "/uploads/init", { kind: "story", ...body });
  const video = { mimeType: "video/mp4", byteSize: 100_000_000 };
  assert.equal((await init({ ...video, durationMs: 60_000 }))[0], 201);
  assert.deepEqual(await init({ ...video, durationMs: 60_001 }), [
    400,
    "MEDIA_DURATION_LIMIT",
  ]);
  assert.deepEqual(
    await init({ mimeType: "image/png", byteSize: 100_000_001 }),
    [400, "MEDIA_SIZE_LIMIT"],
  );
  assert.deepEqual(await init({ mimeType: "image/gif", byteSize: 5 }), [
    400,
    "MEDIA_TYPE_UNSUPPORTED",
  ]);
  const post = await w.media(author, { kind: "post-image" });
  assert.equal((await create(author, { mediaId: post.id })).status, 400);
});

test("[008-AC7] Close Friends cannot be chosen with an empty list, everybody is the default", async () => {
  const [author, friend] = await w.people("a", "b");
  const { id: postId } = await w.post(author);
  const secret = () => create(author, { postId, audience: "CLOSE_FRIENDS" });
  const refused = await secret();
  assert.deepEqual(
    [refused.status, refused.body.code],
    [409, "CLOSE_FRIENDS_EMPTY"],
  );
  assert.equal((await create(author, { postId })).body.audience, "ALL");
  await w.close(author, friend);
  assert.equal((await secret()).body.audience, "CLOSE_FRIENDS");
  await w.account(friend, { state: "DEACTIVATED" });
  assert.equal((await secret()).status, 409);
  assert.equal((await create(author, { postId, audience: "X" })).status, 400);
});

test("[008-AC8] [008-AC48] mentions: existing accounts without Block, up to 10; a hidden one is not shown", async () => {
  const [author, viewer, ...many] = await w.people(
    "a",
    "b",
    ...Array.from({ length: 11 }, (_, i) => `m${i}`),
  );
  const { id: postId } = await w.post(author);
  const mention = (accountId) => ({ kind: "MENTION", accountId, ...at });
  const send = (ids) => create(author, { postId, elements: ids.map(mention) });
  assert.equal((await send(many)).status, 400);
  assert.equal((await send([many[0], many[0]])).status, 400);
  assert.equal((await send(["unknown"])).status, 400);
  await w.block(many[10], author);
  assert.equal((await send([many[10]])).status, 400);
  const { body: story } = await send(many.slice(0, 10));
  assert.equal(story.elements.length, 10);
  await w.account(many[0], { state: "DEACTIVATED" });
  await w.block(viewer, many[1]);
  const seen = await w.ok(viewer, "GET", `/stories/${story.id}`);
  assert.deepEqual(
    seen.elements.map((e) => e.account.id).sort(),
    many.slice(2, 10).sort(),
  );
});

test("[008-AC9] [008-AC10] a post in a story is shown only to those who may see the post", async () => {
  const [author, owner, fan, viewer] = await w.people("a", "o", "f", "v");
  await w.account(owner, { visibility: "PRIVATE" });
  const post = await w.post(owner, { caption: "махфӣ" });
  assert.equal((await create(author, { postId: post.id })).status, 403);
  await w.follow(author, owner);
  await w.follow(fan, owner);
  const { body: story } = await create(author, { postId: post.id });
  assert.equal(story.kind, "POST");
  assert.equal(story.post.id, post.id);
  const read = (user) => w.ok(user, "GET", `/stories/${story.id}`);
  assert.equal((await read(fan)).post.author.id, owner);
  const closed = await read(viewer);
  assert.equal(closed.post, null);
  for (const secret of [post.id, owner, "махфӣ"])
    assert.ok(!JSON.stringify(closed).includes(secret));
  await w.db.post.update({
    where: { id: post.id },
    data: { state: "ARCHIVED" },
  });
  assert.equal((await read(fan)).post, null);
  assert.equal((await create(author, { postId: post.id })).status, 403);
  await w.db.post.delete({ where: { id: post.id } });
  const left = await read(fan);
  assert.deepEqual([left.kind, left.post], ["POST", null]);
});

test("[008-AC11] [008-AC12] elements and their limits", async () => {
  const [author] = await w.people("a");
  const { id: postId } = await w.post(author);
  const send = async (...elements) =>
    (
      await create(author, {
        postId,
        elements: elements.map((e) => ({ ...at, ...e })),
      })
    ).status;
  const poll = (options, question) => ({ kind: "POLL", options, question });
  const ask = (question) => ({ kind: "QUESTION", question });
  const slider = (emoji, question) => ({ kind: "SLIDER", emoji, question });
  const link = (url, text) => ({ kind: "LINK", url, text });
  const x = (n) => "ҷ".repeat(n);
  for (const good of [
    poll([x(24), x(1)], x(80)),
    poll(["а", "б", "в", "г"]),
    ask(x(80)),
    slider("👨‍👩‍👧"),
    slider("😍", x(80)),
    link("https://example.com/a", x(30)),
    link("http://example.com"),
  ])
    assert.equal(await send(good), 201, JSON.stringify(good));
  for (const bad of [
    poll(["а"]),
    poll(["а", "б", "в", "г", "ғ"]),
    poll(["а", "  "]),
    poll([x(25), "б"]),
    poll(["а", "б"], x(81)),
    ask(""),
    ask("  \n"),
    ask(x(81)),
    slider(""),
    slider("аб"),
    slider("😍😍"),
    slider("😍", x(81)),
    link("javascript:alert(1)"),
    link("ftp://example.com"),
    link(""),
    link("https://example.com", x(31)),
    { ...ask("чӣ?"), x: 1.1 },
    { ...ask("чӣ?"), y: "0" },
    { kind: "MUSIC" },
  ])
    assert.equal(await send(bad), 400, JSON.stringify(bad));
  assert.equal(await send(ask("1"), ask("2")), 400);
  assert.equal(
    await send(ask("1"), poll(["а", "б"]), slider("😍"), link("example.com")),
    201,
  );
});

test("[008-AC13] [008-AC15] poll: no result before the answer, the first answer stays", async () => {
  const [author, one, two, three] = await w.people("a", "x", "y", "z");
  const story = await w.story(author, { elements: [POLL] });
  const read = async (user) =>
    (await w.ok(user, "GET", `/stories/${story.id}`)).elements[0];
  await answer(one, story, 0, { choice: 0 });
  const before = await read(two);
  assert.deepEqual([before.answer, before.results], [null, null]);
  const all = await Promise.all([
    answer(two, story, 0, { choice: 1 }),
    answer(two, story, 0, { choice: 1 }),
  ]);
  assert.deepEqual(all[0].body.results, [50, 50]);
  const again = await answer(two, story, 0, { choice: 0 });
  assert.deepEqual([again.body.answer, again.body.results], [1, [50, 50]]);
  assert.equal(await w.db.storyAnswer.count({ where: { accountId: two } }), 1);
  for (const choice of [2, -1, "0", 0.5, undefined])
    assert.equal((await answer(three, story, 0, { choice })).status, 400);
  // [008-AC17] муаллиф натиҷаро мебинад, вале ҷавоб намедиҳад.
  assert.deepEqual((await read(author)).results, [50, 50]);
  assert.equal((await answer(author, story, 0, { choice: 0 })).status, 403);
});

test("[008-AC14] [008-AC15] [008-AC48] slider: average after the answer, blocked and hidden people are not counted", async () => {
  const [author, one, two] = await w.people("a", "x", "y");
  const story = await w.story(author, { elements: [SLIDER, POLL] });
  assert.equal((await answer(one, story, 0, { value: 20 })).body.average, 20);
  assert.equal((await answer(two, story, 0, { value: 80 })).body.average, 50);
  assert.equal((await answer(two, story, 0, { value: 0 })).body.average, 50);
  assert.equal((await answer(two, story, 0, { value: 101 })).status, 400);
  await answer(one, story, 1, { choice: 0 });
  await answer(two, story, 1, { choice: 1 });
  await w.account(one, { state: "DEACTIVATED" });
  const read = async () =>
    (await w.ok(author, "GET", `/stories/${story.id}`)).elements;
  const find = (list, kind) => list.find((e) => e.kind === kind);
  assert.equal(find(await read(), "SLIDER").average, 80);
  assert.deepEqual(find(await read(), "POLL").results, [0, 100]);
  await w.block(two, author);
  assert.equal(find(await read(), "SLIDER").average, null);
});

test("[008-AC16] [008-AC17] questions: several answers, a repeated request gives one row, only the author reads them", async () => {
  const [author, one, two] = await w.people("a", "x", "y");
  const story = await w.story(author, { elements: [QUESTION] });
  const text = "ҷ".repeat(200);
  for (let i = 0; i < 2; i++)
    assert.equal((await answer(one, story, 0, { text }, "same")).status, 200);
  assert.equal((await answer(one, story, 0, { text: "дуюм" })).status, 200);
  assert.equal((await answer(two, story, 0, { text: `${text}1` })).status, 400);
  assert.equal((await answer(two, story, 0, { text: " " })).status, 400);
  const path = `/stories/${story.id}/elements/${story.elements[0].id}/answers`;
  const { answers } = await w.ok(author, "GET", path);
  assert.deepEqual(
    answers.map((row) => [row.account.id, row.text]),
    [
      [one, "дуюм"],
      [one, text],
    ],
  );
  assert.equal(await w.status(one, "GET", path), 403);
  assert.ok(!w.s.logs.join("").includes("дуюм"));
});

test("[008-AC17] [008-AC30] long lists of answers and viewers come by pages without repeats", async () => {
  const [author, ...people] = await w.people(
    "a",
    ...Array.from({ length: 35 }, (_, i) => `v${i}`),
  );
  const story = await w.story(author, { elements: [POLL] });
  const elementId = story.elements[0].id;
  const createdAt = new Date();
  await w.db.storyAnswer.createMany({
    data: people.map((accountId) => ({
      elementId,
      accountId,
      choice: 0,
      createdAt,
    })),
  });
  await w.db.storyView.createMany({
    data: people.map((accountId, i) => ({
      storyId: story.id,
      accountId,
      createdAt,
      likedAt: i === 0 ? createdAt : null,
    })),
  });
  for (const [path, key, id] of [
    [
      `/stories/${story.id}/elements/${elementId}/answers`,
      "answers",
      (row) => row.account.id,
    ],
    [`/stories/${story.id}/viewers`, "viewers", (row) => row.id],
  ]) {
    const first = await w.ok(author, "GET", path);
    const second = await w.ok(
      author,
      "GET",
      `${path}?cursor=${first.nextCursor}`,
    );
    assert.equal(second.nextCursor, null);
    assert.deepEqual(
      [...first[key], ...second[key]].map(id).sort(),
      [...people].sort(),
    );
    if (key === "viewers")
      assert.deepEqual(
        [...first[key], ...second[key]].filter((v) => v.liked).map(id),
        [people[0]],
      );
  }
  await w.account(people[0], { state: "DEACTIVATED" });
  await w.block(people[1], author);
  assert.equal(
    (await w.ok(author, "GET", `/stories/${story.id}`)).viewerCount,
    33,
  );
});

test("[008-AC29] [008-AC31] one view and one like per person, the author is not counted", async () => {
  const [author, viewer] = await w.people("a", "b");
  const { id } = await w.story(author);
  await Promise.all(
    [1, 2, 3].map(() => w.ok(viewer, "PUT", `/stories/${id}/view`)),
  );
  await w.ok(author, "PUT", `/stories/${id}/view`);
  await Promise.all(
    [1, 2, 3].map(() => w.ok(viewer, "PUT", `/stories/${id}/like`)),
  );
  const read = async (user) => w.ok(user, "GET", `/stories/${id}`);
  assert.deepEqual((await read(viewer)).viewer, { seen: true, liked: true });
  assert.equal((await read(author)).viewerCount, 1);
  await w.ok(viewer, "DELETE", `/stories/${id}/like`);
  assert.deepEqual((await read(viewer)).viewer, { seen: true, liked: false });
  assert.equal(await w.status(author, "PUT", `/stories/${id}/like`), 403);
});

test("[008-AC33] deletion removes the story, its file, views, answers and empty highlights", async () => {
  const [author, viewer] = await w.people("a", "b");
  const story = await w.story(author, { elements: [POLL] });
  const kept = await w.story(author);
  await answer(viewer, story, 0, { choice: 0 });
  await w.ok(viewer, "PUT", `/stories/${story.id}/like`);
  const highlight = (ids) =>
    w.ok(
      author,
      "POST",
      "/highlights",
      { name: "Сафар", storyIds: ids },
      { "idempotency-key": crypto.randomUUID() },
    );
  const alone = await highlight([story.id]);
  const both = await highlight([story.id, kept.id]);
  const { objectKey } = await w.db.media.findUnique({
    where: { id: story.mediaId },
  });
  assert.equal(await w.status(viewer, "DELETE", `/stories/${story.id}`), 403);
  await access(w.s.storage.pathOf(objectKey));
  await w.ok(author, "DELETE", `/stories/${story.id}`);
  assert.equal(await w.status(author, "GET", `/stories/${story.id}`), 403);
  assert.equal(await w.db.media.count({ where: { id: story.mediaId } }), 0);
  const where = { storyId: story.id };
  assert.equal(await w.db.storyView.count({ where }), 0);
  assert.equal(await w.db.storyElement.count({ where }), 0);
  assert.equal(await w.db.notification.count({ where }), 0);
  assert.deepEqual(
    (await w.ok(author, "GET", `/highlights?accountId=${author}`)).highlights
      .map((h) => h.id)
      .filter((id) => [alone.id, both.id].includes(id)),
    [both.id],
  );
  for (let i = 0; i < 50; i++) {
    const gone = await access(w.s.storage.pathOf(objectKey)).then(
      () => false,
      () => true,
    );
    if (gone) return;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  assert.fail("the file is still on the disk");
});

test("[008-AC54] a like and a mention give one notification, unlike takes it back", async () => {
  const [author, viewer, outsider] = await w.people("a", "b", "c");
  const { id: postId } = await w.post(author);
  const kinds = async (user) =>
    (await w.ok(user, "GET", "/notifications")).notifications.map((n) => [
      n.kind,
      n.story?.id,
    ]);
  const mention = (accountId) => ({ kind: "MENTION", accountId, ...at });
  await w.close(author, viewer);
  const { body: story } = await create(author, {
    postId,
    audience: "CLOSE_FRIENDS",
    elements: [mention(viewer), mention(outsider)],
  });
  assert.deepEqual(await kinds(viewer), [["STORY_MENTION", story.id]]);
  assert.deepEqual(await kinds(outsider), []);
  const like = (method) => w.ok(viewer, method, `/stories/${story.id}/like`);
  await like("PUT");
  await like("PUT");
  assert.deepEqual(await kinds(author), [["STORY_LIKE", story.id]]);
  await like("DELETE");
  assert.deepEqual(await kinds(author), []);
  await like("PUT");
  assert.equal((await kinds(author)).length, 1);
  await w.expire(story.id);
  assert.deepEqual(await kinds(viewer), []);
  assert.equal((await kinds(author)).length, 1);
});

test("[008-AC54] a mention in a video is told only when the story is ready, a muted kind is silent", async () => {
  const [author, one, two] = await w.people("a", "x", "y");
  await w.ok(two, "PATCH", "/settings", {
    mutedNotifications: ["STORY_MENTION"],
  });
  const mediaId = await upload(author);
  await create(author, {
    mediaId,
    elements: [one, two].map((accountId) => ({
      kind: "MENTION",
      accountId,
      ...at,
    })),
  });
  await w.s.pipeline.idle();
  const count = (recipientId) =>
    w.db.notification.count({ where: { recipientId } });
  assert.deepEqual([await count(one), await count(two)], [1, 0]);
});
