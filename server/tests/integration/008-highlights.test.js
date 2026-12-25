import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { DAY, HOUR, POLL, SLIDER, startStories } from "../helpers/stories.js";
import { createAccountRemoval } from "../../src/services/accountRemoval.js";

let w;
before(async () => {
  w = await startStories();
});
after(() => w?.s.close());

const create = (user, body) =>
  w.call(user, "POST", "/highlights", body, {
    "idempotency-key": crypto.randomUUID(),
  });
const made = async (user, storyIds, more = {}) => {
  const { status, body } = await create(user, {
    name: "Сафар",
    storyIds,
    ...more,
  });
  assert.equal(status, 201, JSON.stringify(body));
  return body;
};
const list = async (user, accountId) =>
  (await w.ok(user, "GET", `/highlights?accountId=${accountId}`)).highlights;
const ids = (highlight) => highlight.stories.map((story) => story.id);
const old = (n) => ({ age: DAY + n * HOUR });

test("[008-AC40] the archive goes from new to old by pages without repeats", async () => {
  const [author] = await w.people("a");
  const all = [];
  for (let i = 0; i < 26; i++)
    all.push((await w.story(author, old(1 + Math.floor(i / 2)))).id);
  const first = await w.ok(author, "GET", "/stories/archive");
  const second = await w.ok(
    author,
    "GET",
    `/stories/archive?cursor=${first.nextCursor}`,
  );
  const both = [...first.stories, ...second.stories];
  assert.equal(first.stories.length, 24);
  assert.equal(second.nextCursor, null);
  assert.deepEqual(both.map((s) => s.id).sort(), [...all].sort());
  const times = both.map((s) => s.expiresAt);
  assert.deepEqual(times, [...times].sort().reverse());
});

test("[008-AC41] name, cover and stories are checked", async () => {
  const [author, other] = await w.people("a", "b");
  const one = await w.story(author, old(3));
  const two = await w.story(author, old(1));
  const foreign = await w.story(other, old(1));
  const status = async (body) => (await create(author, body)).status;
  const storyIds = [one.id, two.id];
  assert.equal(await status({ name: "", storyIds }), 400);
  assert.equal(await status({ name: "   ", storyIds }), 400);
  assert.equal(await status({ name: "ҷ".repeat(16), storyIds }), 400);
  assert.equal(await status({ name: "ном", storyIds: [] }), 400);
  assert.equal(await status({ name: "ном", storyIds: [foreign.id] }), 403);
  assert.equal(
    await status({ name: "ном", storyIds: [one.id], coverStoryId: two.id }),
    400,
  );
  assert.equal(
    await status({
      name: "ном",
      storyIds: Array.from({ length: 101 }, (_, i) => `s${i}`),
    }),
    409,
  );
  const first = await made(author, storyIds, { name: "ҷ".repeat(15) });
  const second = await made(author, storyIds, { coverStoryId: two.id });
  const rows = await list(author, author);
  assert.deepEqual(
    rows.map((row) => [row.id, row.cover.id]),
    [
      [second.id, two.mediaId],
      [first.id, one.mediaId],
    ],
  );
});

test("[008-AC42] [008-AC34] a highlight opens stories after 24 hours, their own link stays closed", async () => {
  const [author, viewer] = await w.people("a", "b");
  const late = await w.story(author, old(1));
  const early = await w.story(author, old(5));
  const { id } = await made(author, [late.id, early.id]);
  const seen = await w.ok(viewer, "GET", `/highlights/${id}`);
  assert.deepEqual(ids(seen), [early.id, late.id]);
  assert.equal("coverStoryId" in seen, false);
  assert.equal(await w.status(viewer, "GET", `/stories/${late.id}`), 403);
  const file = async () => {
    const res = await fetch(`${w.s.base}/api/media/${late.mediaId}`, {
      headers: { "x-test-user": viewer },
    });
    await res.arrayBuffer();
    return res.status;
  };
  assert.equal(await file(), 200);
  for (const change of [
    () => w.account(author, { visibility: "PRIVATE" }),
    async () => {
      await w.account(author, { visibility: "PUBLIC" });
      await w.block(author, viewer);
    },
    async () => {
      await w.block(author, viewer, false);
      await w.account(author, { state: "DEACTIVATED" });
    },
  ]) {
    await change();
    assert.equal(await w.status(viewer, "GET", `/highlights/${id}`), 403);
    assert.equal(
      await w.status(viewer, "GET", `/highlights?accountId=${author}`),
      403,
    );
    assert.equal(await file(), 403);
  }
});

test("[008-AC43] Close Friends stories, name and cover are only for members", async () => {
  const [author, friend, other] = await w.people("a", "f", "o");
  await w.close(author, friend);
  const secret = await w.story(author, {
    ...old(5),
    audience: "CLOSE_FRIENDS",
  });
  const open = await w.story(author, old(1));
  const mixed = await made(author, [secret.id, open.id], {
    coverStoryId: secret.id,
  });
  const hidden = await made(author, [secret.id], { name: "махфӣ" });
  assert.deepEqual(
    (await list(friend, author)).map((h) => [h.id, h.cover.id]),
    [
      [hidden.id, secret.mediaId],
      [mixed.id, secret.mediaId],
    ],
  );
  assert.deepEqual(
    (await list(other, author)).map((h) => [h.id, h.cover.id]),
    [[mixed.id, open.mediaId]],
  );
  assert.deepEqual(ids(await w.ok(other, "GET", `/highlights/${mixed.id}`)), [
    open.id,
  ]);
  assert.deepEqual(
    await w.code(other, "GET", `/highlights/${hidden.id}`),
    await w.code(other, "GET", "/highlights/unknown"),
  );
});

test("[008-AC44] [008-AC45] edit: cover falls back, an empty highlight disappears, stories stay", async () => {
  const [author] = await w.people("a");
  const one = await w.story(author, old(3));
  const two = await w.story(author, old(1));
  const { id } = await made(author, [one.id, two.id], { coverStoryId: two.id });
  const other = await made(author, [one.id]);
  const patch = (body) => w.ok(author, "PATCH", `/highlights/${id}`, body);
  const renamed = await patch({ name: "Кӯҳ" });
  assert.deepEqual([renamed.name, renamed.coverStoryId], ["Кӯҳ", two.id]);
  const less = await patch({ storyIds: [one.id, one.id] });
  assert.deepEqual([ids(less), less.coverStoryId], [[one.id], null]);
  assert.deepEqual(await patch({ storyIds: [] }), { id, deleted: true });
  await w.ok(author, "DELETE", `/highlights/${other.id}`);
  assert.deepEqual(await list(author, author), []);
  assert.equal(await w.db.story.count({ where: { authorId: author } }), 2);
});

test("[008-AC46] after 24 hours a highlight takes no views, likes or answers and keeps old results", async () => {
  const [author, voter, other] = await w.people("a", "v", "o");
  const story = await w.story(author, { elements: [POLL, SLIDER] });
  const at = (kind) => story.elements.find((e) => e.kind === kind).id;
  const answer = (user, kind, body) =>
    w.code(
      user,
      "POST",
      `/stories/${story.id}/elements/${at(kind)}/answers`,
      body,
      { "idempotency-key": crypto.randomUUID() },
    );
  await answer(voter, "POLL", { choice: 1 });
  const { id } = await made(author, [story.id]);
  await w.expire(story.id);
  const ended = [409, "STORY_ENDED"];
  assert.deepEqual(await answer(other, "POLL", { choice: 0 }), ended);
  assert.deepEqual(await answer(other, "SLIDER", { value: 5 }), ended);
  assert.deepEqual(
    await w.code(other, "PUT", `/stories/${story.id}/like`),
    ended,
  );
  assert.equal(await w.status(other, "PUT", `/stories/${story.id}/view`), 403);
  assert.equal(await w.db.storyView.count({ where: { storyId: story.id } }), 0);
  const poll = async (user) =>
    (await w.ok(user, "GET", `/highlights/${id}`)).stories[0].elements.find(
      (e) => e.kind === "POLL",
    );
  assert.deepEqual((await poll(voter)).results, [0, 100]);
  assert.deepEqual((await poll(author)).results, [0, 100]);
  assert.equal((await poll(other)).results, null);
});

test("[008-AC47] a stranger cannot change a highlight and learns nothing", async () => {
  const [author, other] = await w.people("a", "b");
  const story = await w.story(author, old(1));
  const { id } = await made(author, [story.id]);
  for (const [method, body] of [
    ["PATCH", { name: "дигар" }],
    ["PATCH", { storyIds: [] }],
    ["DELETE", undefined],
  ])
    assert.deepEqual(
      await w.code(other, method, `/highlights/${id}`, body),
      await w.code(other, method, "/highlights/unknown", body),
    );
  assert.equal((await list(author, author))[0].name, "Сафар");
});

test("[008-AC49] the final deletion leaves no stories, answers or lists", async () => {
  const [gone, friend] = await w.people("gone", "friend");
  const story = await w.story(gone, { elements: [POLL] });
  const foreign = await w.story(friend, {
    elements: [POLL, { kind: "MENTION", accountId: gone }],
  });
  await made(gone, [story.id]);
  await w.close(gone, friend);
  await w.close(friend, gone);
  const poll = foreign.elements.find((e) => e.kind === "POLL");
  await w.db.storyAnswer.create({
    data: { elementId: poll.id, accountId: gone, choice: 0 },
  });
  await w.ok(gone, "PUT", `/stories/${foreign.id}/like`);
  await w.account(gone, { state: "DELETING", deleteAt: new Date(0) });
  await createAccountRemoval({
    db: w.db,
    storage: w.s.storage,
    now: () => new Date(),
    logger: { error: (...args) => assert.fail(JSON.stringify(args)) },
  }).sweep();
  const accountId = gone;
  assert.deepEqual(
    await Promise.all([
      w.db.story.count({ where: { authorId: gone } }),
      w.db.highlight.count({ where: { accountId } }),
      w.db.storyView.count({ where: { accountId } }),
      w.db.storyAnswer.count({ where: { accountId } }),
      w.db.storyElement.count({ where: { accountId } }),
      w.db.closeFriend.count({
        where: { OR: [{ ownerId: gone }, { friendId: gone }] },
      }),
      w.db.media.count({ where: { ownerId: gone } }),
    ]),
    [0, 0, 0, 0, 0, 0, 0],
  );
  assert.equal(await w.db.story.count({ where: { id: foreign.id } }), 1);
});
