import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { startReels } from "../helpers/reels.js";

let w;
let ali;
let fan;
let stranger;
before(async () => {
  w = await startReels();
  ali = await w.person("ali");
  fan = await w.person("fan");
  stranger = await w.person("stranger");
  await w.follow(fan, ali);
});
after(() => w?.close());

const ids = (rows) => rows.map((row) => row.id);
const content = async (viewer, owner, kind) =>
  (await w.api(viewer, "GET", `/profiles/${owner.id}/content/${kind}`)).items;

test("[010-AC23] Share to Feed puts a Reel into Posts and the feed, and counts it once", async () => {
  const author = await w.person("feeder");
  await w.follow(fan, author);
  const shared = await w.reel(author, { inFeed: true });
  const only = await w.reel(author, { inFeed: false });
  assert.deepEqual(ids(await content(fan, author, "posts")), [shared.id]);
  assert.deepEqual(ids(await content(fan, author, "reels")), [
    only.id,
    shared.id,
  ]);
  const feed = ids((await w.api(fan, "GET", "/feed")).posts);
  assert.ok(feed.includes(shared.id) && !feed.includes(only.id));
  const profile = await w.api(fan, "GET", `/profiles/${author.id}`);
  assert.equal(profile.counts.posts, 2);
  await w.api(author, "PATCH", `/reels/${shared.id}`, { inFeed: false });
  assert.deepEqual(await content(fan, author, "posts"), []);
  assert.equal((await content(fan, author, "reels")).length, 2);
});

test("[010-AC27] the author pins, archives, restores and deletes a Reel like a post", async () => {
  const author = await w.person("manager");
  const reels = [];
  for (let i = 0; i < 4; i++)
    reels.push(await w.reel(author, { inFeed: i % 2 === 0 }));
  const pin = (index, kind = "reels") =>
    w.status(
      author,
      "PUT",
      `/profiles/${author.id}/pins/${kind}/${reels[index].id}`,
    );
  assert.equal(await pin(0, "posts"), 200, "a shared Reel is also in Posts");
  assert.equal(await pin(1, "posts"), 403, "this one is only in Reels");
  assert.equal(await pin(1), 200);
  assert.equal(await pin(2), 200);
  assert.equal(await pin(3), 409);

  const { id } = reels[1];
  await w.api(author, "POST", `/posts/${id}/archive`);
  assert.equal(await w.status(fan, "GET", `/reels/${id}`), 403);
  const { posts } = await w.api(author, "GET", "/posts/archived");
  assert.deepEqual(
    posts.map((post) => [post.id, post.kind]),
    [[id, "REEL"]],
  );
  await w.api(author, "POST", `/posts/${id}/restore`);
  assert.equal(await w.status(fan, "GET", `/reels/${id}`), 200);

  await w.api(author, "PATCH", `/reels/${id}`, {
    likesHidden: true,
    commentsOff: true,
    caption: "нав #сафар",
  });
  await w.api(fan, "POST", "/likes", { postId: id });
  const seen = await w.api(fan, "GET", `/reels/${id}`);
  assert.deepEqual(
    [seen.caption, seen.likeCount, seen.commentCount, seen.viewer.liked],
    ["нав #сафар", null, null, true],
  );
  assert.equal(await w.status(fan, "PATCH", `/reels/${id}`, {}), 403);
  assert.equal(await w.status(fan, "DELETE", `/posts/${id}`), 403);
  await w.api(author, "DELETE", `/posts/${id}`);
  assert.equal(await w.status(author, "GET", `/reels/${id}`), 403);
  assert.equal(
    await w.db.media.count({ where: { id: reels[1].media[0].id } }),
    0,
  );
});

// Як ҷадвал: ҳар роҳе, ки Reel, файл ё садои онро медиҳад.
async function openings(viewer, reel, audioId, chatId) {
  const look = async (url) => (await w.status(viewer, "GET", url)) === 200;
  const has = async (url, pick) => {
    const res = await w.s.call(viewer.id, "GET", `/api${url}`);
    return res.status === 200 && pick(res.body).includes(reel.id);
  };
  const [file] = reel.media;
  const raw = async (url) =>
    (await w.fetch(viewer, `/api${url}`)).status === 200;
  const chat = await w.s.call(viewer.id, "GET", `/api/conversations/${chatId}`);
  return {
    reel: await look(`/reels/${reel.id}`),
    post: await look(`/posts/${reel.id}`),
    following: await has("/reels?tab=following", (b) => ids(b.reels)),
    friends: await has("/reels?tab=friends", (b) => ids(b.reels)),
    profile: await has(`/profiles/${reel.authorId}/content/reels`, (b) =>
      ids(b.items),
    ),
    saved: await has("/saves", (b) =>
      ids(b.items.map((i) => i.post).filter(Boolean)),
    ),
    search: await has("/search?type=reels&q=махфӣ", (b) => ids(b.posts)),
    history: await has("/reels/history", (b) =>
      ids(b.items.map((i) => i.reel)),
    ),
    audio: await look(`/audio/${audioId}`),
    audioReels: await has(`/audio/${audioId}/reels`, (b) => ids(b.reels)),
    card: chat.body.messages.some((m) => m.card?.available),
    file: await raw(`/media/${file.id}`),
    poster: await raw(`/media/${file.id}/poster`),
    download: await raw(`/reels/${reel.id}/download`),
  };
}

test("[010-AC36] [010-AC13] every road to a Reel opens and closes together", async () => {
  const author = await w.person("closed_one", "PRIVATE");
  const friend = await w.person("friend_one");
  const viewer = await w.person("viewer_one");
  await w.friends(viewer, author);
  await w.friends(viewer, friend);
  await w.follow(friend, author);
  const store = async (text) =>
    (await w.s.storage.put({ bytes: Buffer.from(text) })).objectKey;
  const reel = await w.reel(author, { caption: "махфӣ", allowDownload: true });
  await w.db.media.update({
    where: { id: reel.media[0].id },
    data: { objectKey: await store("video"), posterKey: await store("poster") },
  });
  const audio = await w.db.audio.create({
    data: {
      kind: "ORIGINAL",
      owner: { connect: { id: author.id } },
      sourcePost: { connect: { id: reel.id } },
      media: {
        create: {
          ownerId: author.id,
          kind: "audio",
          mimeType: "audio/mp4",
          byteSize: 1,
          objectKey: await store("sound"),
          state: "PUBLISHED",
        },
      },
    },
  });
  await w.api(friend, "POST", "/likes", { postId: reel.id });
  await w.api(viewer, "POST", "/saves", { postId: reel.id });
  await w.api(viewer, "POST", `/reels/${reel.id}/views`, {}, 201);
  const chat = await w.s.services.conversations.open(author.id, viewer.id);
  await w.api(author, "POST", "/shares", {
    card: { kind: "REEL", id: reel.id },
    accountIds: [viewer.id],
    key: "k",
  });
  const all = async (expected, why, who = viewer) => {
    const open = await openings(who, reel, audio.id, chat.id);
    for (const [road, value] of Object.entries(open))
      assert.equal(value, expected, `${why}: ${road}`);
  };
  await all(true, "accepted follower");
  await w.api(author, "POST", `/posts/${reel.id}/archive`);
  await all(false, "archived");
  await w.api(author, "POST", `/posts/${reel.id}/restore`);
  await all(true, "restored");
  await w.db.follow.updateMany({
    where: { followerId: viewer.id, followingId: author.id },
    data: { status: "PENDING" },
  });
  await all(false, "follow lost");
  await w.db.follow.updateMany({
    where: { followerId: viewer.id, followingId: author.id },
    data: { status: "ACCEPTED" },
  });
  // Манъи Download танҳо як роҳро мебандад.
  await w.api(author, "PATCH", `/reels/${reel.id}`, { allowDownload: false });
  const open = await openings(viewer, reel, audio.id, chat.id);
  assert.deepEqual(
    Object.keys(open).filter((road) => !open[road]),
    ["download"],
  );
  assert.equal(
    (await w.fetch(author, `/api/reels/${reel.id}/download`)).status,
    403,
  );
  await w.db.restriction.create({
    data: { ownerId: author.id, targetId: viewer.id, blocked: true },
  });
  const blocked = await openings(viewer, reel, audio.id, chat.id);
  delete blocked.card;
  for (const [road, value] of Object.entries(blocked))
    assert.equal(value, false, `blocked: ${road}`);
  assert.equal(await w.status(stranger, "GET", `/reels/${reel.id}`), 403);
});

test("[010-AC12] a Reel goes to a chat as its own card and counts as a share", async () => {
  const reel = await w.reel(ali, { caption: "корт" });
  const send = (key) =>
    w.api(fan, "POST", "/shares", {
      card: { kind: "REEL", id: reel.id },
      accountIds: [stranger.id],
      key,
    });
  const { sent } = await send("one");
  await send("two");
  const { messages } = await w.api(
    stranger,
    "GET",
    `/conversations/${sent[0].conversationId}`,
  );
  assert.deepEqual(
    [messages[0].card.kind, messages[0].card.id, messages[0].card.caption],
    ["REEL", reel.id, "корт"],
  );
  assert.match(messages[0].card.media.poster, /\/poster\?v=/);
  // Пост ба ҷойи Reel ва баръакс қабул намешавад.
  assert.equal(
    await w.status(fan, "POST", "/shares", {
      card: { kind: "POST", id: reel.id },
      accountIds: [stranger.id],
      key: "x",
    }),
    403,
  );
  await w.api(fan, "POST", "/stories", { postId: reel.id }, 201);
  const row = await w.db.post.findUnique({
    where: { id: reel.id },
    include: { shareMarks: true },
  });
  assert.equal(row.shareCount, 3);
  assert.equal(row.shareMarks.length, 1, "one mark for the recommendations");
});
