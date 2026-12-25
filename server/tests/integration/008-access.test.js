import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { DAY, HOUR, POLL, startStories } from "../helpers/stories.js";

let w;
before(async () => {
  w = await startStories();
});
after(() => w?.s.close());

const strip = ({ status, body: { requestId, ...body } }) => ({ status, body });
const file = async (user, id) => {
  const res = await fetch(`${w.s.base}/api/media/${id}`, {
    headers: { "x-test-user": user },
  });
  await res.arrayBuffer();
  return res.status;
};
const bar = async (user, cursor = "") =>
  w.ok(user, "GET", `/stories/bar?cursor=${cursor}`);
const ring = async (user, owner) =>
  (await w.ok(user, "GET", `/profiles/${owner}`)).ring;

// Ҳар дархости хондан ва амал ба як Story. Рӯйхати ҷавобҳо барои бегона бояд ба «мавҷуд нест» баробар бошад.
const requests = (story) => [
  ["GET", `/stories/${story.id}`],
  ["PUT", `/stories/${story.id}/view`],
  ["PUT", `/stories/${story.id}/like`],
  ["GET", `/stories/${story.id}/viewers`],
  ["DELETE", `/stories/${story.id}`],
  ["GET", `/stories/${story.id}/elements/${story.elements[0].id}/answers`],
  [
    "POST",
    `/stories/${story.id}/elements/${story.elements[0].id}/answers`,
    { choice: 0 },
    { "idempotency-key": "k" },
  ],
];

for (const [name, arrange] of [
  ["expired", async ({ story }) => w.expire(story.id)],
  [
    "private without follow",
    async ({ author }) => w.account(author, { visibility: "PRIVATE" }),
  ],
  [
    "private with a waiting request",
    async ({ author, viewer }) => {
      await w.account(author, { visibility: "PRIVATE" });
      await w.follow(viewer, author, "PENDING");
    },
  ],
  ["blocked by the author", ({ author, viewer }) => w.block(author, viewer)],
  ["blocked by the viewer", ({ author, viewer }) => w.block(viewer, author)],
  [
    "outside Close Friends",
    async ({ author, viewer, story }) => {
      await w.follow(viewer, author);
      await w.db.story.update({
        where: { id: story.id },
        data: { audience: "CLOSE_FRIENDS" },
      });
    },
  ],
  [
    "hidden account",
    ({ author }) => w.account(author, { state: "DEACTIVATED" }),
  ],
  [
    "still processing",
    ({ story }) =>
      w.db.story.update({
        where: { id: story.id },
        data: { state: "PROCESSING" },
      }),
  ],
])
  test(`[008-AC34] [008-AC35] [008-AC32] ${name}: page, API and file answer like for an unknown story`, async () => {
    const [author, viewer] = await w.people("author", "viewer");
    const story = await w.story(author, { elements: [POLL] });
    assert.equal(await w.status(viewer, "GET", `/stories/${story.id}`), 200);
    assert.equal(await file(viewer, story.mediaId), 200);
    await arrange({ author, viewer, story });
    const unknown = { id: "unknown", elements: [{ id: "unknown" }] };
    const [real, missing] = [requests(story), requests(unknown)];
    for (const [i, request] of real.entries())
      assert.deepEqual(
        strip(await w.call(viewer, ...request)),
        strip(await w.call(viewer, ...missing[i])),
        request.join(" "),
      );
    assert.equal(await file(viewer, story.mediaId), 403);
    assert.equal(
      await w.status(viewer, "GET", `/stories/account/${author}`),
      403,
    );
    assert.equal(
      await w.db.storyView.count({ where: { storyId: story.id } }),
      0,
    );
    assert.ok(await w.db.story.findUnique({ where: { id: story.id } }));
  });

test("[008-AC36] a direct link opens an active public story without a follow", async () => {
  const [author, viewer] = await w.people("a", "b");
  const story = await w.story(author);
  const body = await w.ok(viewer, "GET", `/stories/${story.id}`);
  assert.equal(body.id, story.id);
  assert.equal(body.active, true);
  assert.equal("viewerCount" in body, false);
});

test("[008-AC32] [008-AC34] after 24 hours the author still opens the story and it is in the archive", async () => {
  const [author, viewer] = await w.people("a", "b");
  const story = await w.story(author);
  await w.follow(viewer, author);
  assert.equal(
    (await w.ok(author, "GET", "/stories/archive")).stories.length,
    0,
  );
  await w.expire(story.id);
  assert.equal((await bar(viewer)).accounts.length, 0);
  assert.equal(await ring(viewer, author), null);
  assert.equal(
    (await w.ok(author, "GET", `/stories/${story.id}`)).active,
    false,
  );
  assert.equal(await file(author, story.mediaId), 200);
  const { stories } = await w.ok(author, "GET", "/stories/archive");
  assert.deepEqual(
    stories.map((s) => s.id),
    [story.id],
  );
  assert.equal(
    (await w.ok(viewer, "GET", "/stories/archive")).stories.length,
    0,
  );
});

test("[008-AC19] the bar: unseen first, new to old, by pages without repeats", async () => {
  const [me, ...authors] = await w.people(
    "me",
    ...Array.from({ length: 23 }, (_, i) => `p${i}`),
  );
  for (const [i, author] of authors.entries()) {
    await w.follow(me, author);
    const { id } = await w.story(author, { age: i * 60_000 });
    if (i < 3) await w.ok(me, "PUT", `/stories/${id}/view`);
  }
  const [stranger] = await w.people("stranger");
  await w.story(stranger);
  const first = await bar(me);
  const second = await bar(me, first.nextCursor);
  assert.equal(first.accounts.length, 20);
  assert.equal(second.nextCursor, null);
  assert.deepEqual(
    [...first.accounts, ...second.accounts].map((a) => a.id),
    [...authors.slice(3), ...authors.slice(0, 3)],
  );
  assert.deepEqual(first.own, { ring: null });
  assert.equal(await w.status(me, "GET", "/stories/bar?cursor=bad"), 400);
});

test("[008-AC20] the ring says new, close friends and seen; one's own ring does not change", async () => {
  const [author, friend, other] = await w.people("a", "friend", "other");
  await w.close(author, friend);
  assert.equal(await ring(friend, author), null);
  const open = await w.story(author);
  assert.equal(await ring(friend, author), "NEW");
  assert.equal(await ring(author, author), "NEW");
  const secret = await w.story(author, { audience: "CLOSE_FRIENDS" });
  assert.equal(await ring(friend, author), "CLOSE");
  assert.equal(await ring(other, author), "NEW");
  await w.ok(friend, "PUT", `/stories/${secret.id}/view`);
  assert.equal(await ring(friend, author), "NEW");
  await w.ok(friend, "PUT", `/stories/${open.id}/view`);
  assert.equal(await ring(friend, author), "SEEN_CLOSE");
  await w.ok(other, "PUT", `/stories/${open.id}/view`);
  assert.equal(await ring(other, author), "SEEN");
  await w.ok(author, "PUT", `/stories/${open.id}/view`);
  assert.equal(await ring(author, author), "CLOSE");
  assert.equal(await w.db.storyView.count({ where: { accountId: author } }), 0);
});

test("[008-AC20] the author of a post carries the ring", async () => {
  const [author, viewer] = await w.people("a", "b");
  const post = await w.post(author);
  const read = async () =>
    (await w.ok(viewer, "GET", `/posts/${post.id}`)).author.ring;
  assert.equal(await read(), null);
  await w.story(author);
  assert.equal(await read(), "NEW");
});

test("[008-AC23] muted stories leave the bar, the ring stays, unmute returns them", async () => {
  const [me, author] = await w.people("me", "a");
  await w.follow(me, author);
  await w.story(author);
  const mute = (mutedStories) =>
    w.ok(me, "PATCH", `/profiles/${author}/restriction`, { mutedStories });
  await mute(true);
  assert.equal((await bar(me)).accounts.length, 0);
  assert.equal(await ring(me, author), "NEW");
  assert.equal(await w.status(me, "GET", `/stories/account/${author}`), 200);
  await mute(false);
  assert.equal((await bar(me)).accounts.length, 1);
});

test("[008-AC24] stories of an account go from old to new", async () => {
  const [author, viewer] = await w.people("a", "b");
  const late = await w.story(author, { age: HOUR });
  const early = await w.story(author, { age: 5 * HOUR });
  await w.story(author, { age: DAY + HOUR });
  const { stories } = await w.ok(viewer, "GET", `/stories/account/${author}`);
  assert.deepEqual(
    stories.map((s) => s.id),
    [early.id, late.id],
  );
});

test("[008-AC37] the list of Close Friends: search, add, remove, only connected people", async () => {
  const [me, fan, idol, stranger] = await w.people("me", "fan", "idol", "str");
  await w.follow(fan, me);
  await w.follow(me, idol);
  const list = async (kind, q = "") =>
    (await w.ok(me, "GET", `/close-friends?list=${kind}&q=${q}`)).accounts.map(
      (a) => a.id,
    );
  assert.deepEqual(await list("suggested"), [fan, idol]);
  assert.deepEqual(await list("suggested", "IDO"), [idol]);
  await w.ok(me, "PUT", `/close-friends/${fan}`);
  await w.ok(me, "PUT", `/close-friends/${fan}`);
  assert.deepEqual(await list("members"), [fan]);
  assert.deepEqual(await list("suggested"), [idol]);
  assert.equal(await w.status(me, "PUT", `/close-friends/${stranger}`), 404);
  assert.equal(await w.status(me, "PUT", `/close-friends/${me}`), 400);
  // [008-AC47] ҳар кас танҳо рӯйхати худро мебинад.
  assert.deepEqual(
    (await w.ok(fan, "GET", "/close-friends?list=members")).accounts,
    [],
  );
  await w.ok(me, "DELETE", `/close-friends/${fan}`);
  assert.deepEqual(await list("members"), []);
});

test("[008-AC38] a change of the list works at once for old stories and gives no notification", async () => {
  const [author, friend] = await w.people("a", "friend");
  await w.follow(friend, author);
  const story = await w.story(author, { audience: "CLOSE_FRIENDS" });
  const open = () => w.status(friend, "GET", `/stories/${story.id}`);
  assert.equal(await open(), 403);
  await w.ok(author, "PUT", `/close-friends/${friend}`);
  assert.equal(await open(), 200);
  assert.equal(await file(friend, story.mediaId), 200);
  assert.equal(
    await w.db.notification.count({ where: { recipientId: friend } }),
    0,
  );
  // Узвият профили Private-ро намекушояд, қатъи обуна узвиятро намегирад.
  await w.account(author, { visibility: "PRIVATE" });
  await w.ok(friend, "DELETE", `/follows/${author}`);
  assert.equal(await open(), 403);
  assert.equal(await w.db.closeFriend.count({ where: { ownerId: author } }), 1);
  await w.account(author, { visibility: "PUBLIC" });
  assert.equal(await open(), 200);
  await w.ok(author, "DELETE", `/close-friends/${friend}`);
  assert.equal(await open(), 403);
});

test("[008-AC39] Block removes both people from both lists, Unblock does not return them", async () => {
  const [a, b] = await w.people("a", "b");
  await w.close(a, b);
  await w.close(b, a);
  await w.block(a, b);
  const count = () =>
    w.db.closeFriend.count({ where: { ownerId: { in: [a, b] } } });
  assert.equal(await count(), 0);
  await w.block(a, b, false);
  assert.equal(await count(), 0);
});
