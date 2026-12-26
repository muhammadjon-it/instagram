import test, { after, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { makeAccount, makeImage, startStack } from "../helpers/env.js";

let s;
let ali;
let vali;
let sami;
let closed;
before(async () => {
  s = await startStack();
});
after(() => s?.close());
beforeEach(async () => {
  await s.db.account.deleteMany();
  ali = await makeAccount(s.db, "ali");
  vali = await makeAccount(s.db, "vali");
  sami = await makeAccount(s.db, "sami");
  closed = await makeAccount(s.db, "closed", "PRIVATE");
});

const get = (who, path) => s.call(who.id, "GET", `/api${path}`);
const profile = async (who, name) =>
  (await get(who, `/profiles/by-username/${name}`)).body;
const follow = (who, target) =>
  s.call(who.id, "POST", "/api/follows", { followingId: target.id });
const unfollow = (who, target) =>
  s.call(who.id, "DELETE", `/api/follows/${target.id}`);
const decide = (who, follower, accepted) =>
  s.call(who.id, "PATCH", "/api/follows/decision", {
    followerId: follower.id,
    accepted,
  });
const edit = (who, body, target = who) =>
  s.call(who.id, "PATCH", `/api/profiles/${target.id}`, body);
const visibility = (who, value) =>
  s.call(who.id, "PATCH", `/api/accounts/${who.id}/visibility`, {
    visibility: value,
  });
const restrict = (who, target, body) =>
  s.call(who.id, "PATCH", `/api/profiles/${target.id}/restriction`, body);
const pin = (who, kind, id, method = "PUT", owner = who) =>
  s.call(who.id, method, `/api/profiles/${owner.id}/pins/${kind}/${id}`);
const names = (list) => list.body.items.map((item) => item.username);

let clock = Date.parse("2026-12-01T00:00:00Z");
const file = (owner, kind) =>
  s.db.media.create({
    data: {
      ownerId: owner.id,
      kind,
      mimeType: kind === "reel" ? "video/mp4" : "image/jpeg",
      byteSize: 1,
      state: "PUBLISHED",
      queuedAt: new Date(),
    },
  });
async function addPost(owner, data = {}) {
  const { id } = await file(owner, "post-image");
  return s.db.post.create({
    data: {
      authorId: owner.id,
      state: "PUBLISHED",
      createdAt: new Date((clock += 1000)),
      media: { connect: { id } },
      ...data,
    },
    include: { media: true },
  });
}
const addReel = async (owner, data = {}) =>
  s.db.post.create({
    data: {
      authorId: owner.id,
      kind: "REEL",
      inFeed: false,
      state: "PUBLISHED",
      createdAt: new Date((clock += 1000)),
      media: { connect: { id: (await file(owner, "reel")).id } },
      ...data,
    },
  });

test("[003-AC1] profile shows fields, counts and owner data by viewer", async () => {
  await addPost(ali);
  await addPost(ali, { state: "PROCESSING" });
  await addReel(ali);
  await follow(vali, ali);
  await edit(ali, { displayName: "Алӣ", bio: "салом", links: ["example.com"] });
  const own = await profile(ali, "ALI");
  assert.deepEqual(own.counts, { posts: 2, followers: 1, following: 0 });
  assert.deepEqual(
    [own.isOwner, own.displayName, own.bio, own.requestCount, own.language],
    [true, "Алӣ", "салом", 0, "tg"],
  );
  assert.deepEqual(own.links, ["https://example.com/"]);
  const other = await profile(vali, "ali");
  assert.deepEqual([other.isOwner, other.followStatus], [false, "ACCEPTED"]);
  assert.ok(!("requestCount" in other) && !("language" in other));
  assert.equal((await profile(ali, "vali")).followsMe, true);
});

test("[003-AC1] content is paged, own likes are marked and drafts stay hidden", async () => {
  const posts = [];
  for (let i = 0; i < 26; i++) posts.push(await addPost(ali));
  await addPost(ali, { state: "FAILED" });
  await s.call(vali.id, "POST", "/api/likes", { postId: posts[25].id });
  await pin(ali, "posts", posts[0].id);
  const path = `/profiles/${ali.id}/content/posts`;
  const first = (await get(vali, path)).body;
  assert.equal(first.items.length, 25, "1 pinned + 24");
  assert.deepEqual(
    [first.items[0].id, first.items[0].pinned],
    [posts[0].id, true],
  );
  assert.deepEqual([first.items[1].liked, first.items[1].likeCount], [true, 1]);
  const second = (await get(vali, `${path}?cursor=${first.nextCursor}`)).body;
  assert.equal(second.nextCursor, null);
  assert.deepEqual(
    [...first.items, ...second.items].map((item) => item.id).sort(),
    posts.map((post) => post.id).sort(),
  );
  assert.equal((await get(ali, `/profiles/${ali.id}/content/x`)).status, 400);
});

test("[003-AC1] owner pins up to three posts and reels, others cannot", async () => {
  const posts = [await addPost(ali), await addPost(ali), await addPost(ali)];
  const reel = await addReel(ali);
  const results = await Promise.all([
    ...posts.map((post) => pin(ali, "posts", post.id)),
    pin(ali, "reels", reel.id),
  ]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 200, 200, 409]);
  assert.equal(
    results.find((r) => r.status === 409).body.messageKey,
    "errors.pinLimit",
  );
  for (const post of posts) await pin(ali, "posts", post.id, "DELETE");
  assert.equal((await pin(ali, "reels", reel.id)).status, 200);
  assert.equal((await pin(vali, "posts", posts[0].id)).status, 403);
  assert.equal((await pin(vali, "posts", posts[0].id, "PUT", ali)).status, 403);
});

test("[003-AC2] edited profile stays, wrong values change nothing", async () => {
  const good = {
    displayName: "Алӣ",
    bio: "сатри 1\nсатри 2",
    links: ["https://a.example/x?y=1", "b.example", "b.example"],
  };
  assert.equal((await edit(ali, good)).status, 200);
  for (const [bad, field, code] of [
    [{ bio: "x".repeat(151) }, "bio", "TOO_LONG"],
    [{ displayName: "x".repeat(65) }, "displayName", "TOO_LONG"],
    [{ displayName: "a\nb" }, "displayName", "INVALID"],
    [{ bio: 5 }, "bio", "INVALID"],
    [{ links: ["javascript:alert(1)"] }, "links", "INVALID"],
    [{ links: ["not a link"] }, "links", "INVALID"],
    [{ links: ["https://user:pass@a.example"] }, "links", "INVALID"],
    [{ links: Array(6).fill("a.example") }, "links", "TOO_MANY"],
    [{ links: "a.example" }, "links", "INVALID"],
  ]) {
    const r = await edit(ali, { displayName: "Дигар", ...bad });
    assert.equal(r.status, 400, JSON.stringify(bad));
    assert.equal(r.body.fieldErrors[field].code, code, JSON.stringify(bad));
  }
  const saved = await profile(ali, "ali");
  assert.deepEqual(
    [saved.displayName, saved.bio, saved.links],
    [
      good.displayName,
      good.bio,
      ["https://a.example/x?y=1", "https://b.example/"],
    ],
  );
  assert.equal((await edit(vali, { bio: "x" }, ali)).status, 403);
  await edit(ali, { displayName: "  ", bio: "" });
  const empty = await profile(ali, "ali");
  assert.deepEqual([empty.displayName, empty.bio], [null, null]);
});

test("[003-AC2] avatar is an own finished avatar file and can be removed", async () => {
  const up = await s.upload(
    ali.id,
    "avatar",
    "image/jpeg",
    await makeImage(300, 200),
  );
  assert.equal(up.status, 202);
  await s.pipeline.idle();
  assert.equal((await edit(ali, { avatarMediaId: up.id })).status, 200);
  assert.equal((await profile(vali, "ali")).avatarMediaId, up.id);
  const seen = await fetch(`${s.base}/api/media/${up.id}`, {
    headers: { "x-test-user": vali.id },
  });
  assert.equal(seen.status, 200);
  await seen.arrayBuffer();
  assert.equal((await edit(vali, { avatarMediaId: up.id })).status, 403);
  const post = await file(ali, "post-image");
  assert.equal((await edit(ali, { avatarMediaId: post.id })).status, 400);
  await edit(ali, { avatarMediaId: null });
  assert.equal((await profile(ali, "ali")).avatarMediaId, null);
});

test("[003-AC3] self follow is refused, repeats and unfollow count once", async () => {
  assert.equal((await follow(ali, ali)).status, 400);
  await Promise.all([follow(ali, vali), follow(ali, vali), follow(ali, vali)]);
  assert.equal((await profile(ali, "vali")).counts.followers, 1);
  assert.equal((await profile(ali, "ali")).counts.following, 1);
  await unfollow(ali, vali);
  await unfollow(ali, vali);
  const p = await profile(ali, "vali");
  assert.deepEqual([p.counts.followers, p.followStatus], [0, null]);
});

test("[003-AC4] public profile without posts gives an empty list", async () => {
  const list = await get(vali, `/profiles/${ali.id}/content/posts`);
  assert.deepEqual(
    [list.status, list.body],
    [200, { items: [], nextCursor: null }],
  );
});

test("[003-AC5] only the owner changes visibility, a wrong value changes nothing", async () => {
  const r = await s.call(
    vali.id,
    "PATCH",
    `/api/accounts/${ali.id}/visibility`,
    { visibility: "PRIVATE" },
  );
  assert.equal(r.status, 403);
  assert.equal((await visibility(ali, "x")).status, 400);
  assert.equal((await profile(ali, "ali")).visibility, "PUBLIC");
  assert.equal((await visibility(ali, "PRIVATE")).body.visibility, "PRIVATE");
  await s.db.account.update({
    where: { id: vali.id },
    data: { accountType: "BUSINESS" },
  });
  assert.equal((await visibility(vali, "PRIVATE")).status, 400);
  assert.equal((await profile(vali, "vali")).visibility, "PUBLIC");
});

test("[003-AC6] private to public accepts waiting requests and keeps followers", async () => {
  await follow(ali, closed);
  await decide(closed, ali, true);
  await follow(vali, closed);
  await visibility(closed, "PUBLIC");
  const p = await profile(vali, "closed");
  assert.deepEqual([p.followStatus, p.counts.followers], ["ACCEPTED", 2]);
});

test("[003-AC6] a request sent while the profile opens is never left waiting", async () => {
  for (let i = 0; i < 8; i++) {
    await s.db.follow.deleteMany();
    await visibility(closed, "PRIVATE");
    await Promise.all([follow(ali, closed), visibility(closed, "PUBLIC")]);
    assert.equal((await profile(ali, "closed")).followStatus, "ACCEPTED");
  }
});

test("[003-AC7] public to private keeps followers, new follows wait", async () => {
  await follow(vali, ali);
  await visibility(ali, "PRIVATE");
  assert.equal((await profile(vali, "ali")).canView, true);
  assert.equal((await follow(sami, ali)).body.status, "PENDING");
  assert.equal((await profile(sami, "ali")).canView, false);
});

test("[003-AC8] request waits, does not raise the counter and can be taken back", async () => {
  assert.equal((await follow(ali, closed)).body.status, "PENDING");
  await follow(ali, closed);
  assert.equal(await s.db.follow.count(), 1);
  assert.equal((await profile(ali, "closed")).counts.followers, 0);
  assert.equal((await profile(closed, "closed")).requestCount, 1);
  assert.deepEqual(names(await get(closed, "/follows/requests")), ["ali"]);
  assert.deepEqual(names(await get(ali, "/follows/requests")), []);
  await unfollow(ali, closed);
  assert.equal((await profile(closed, "closed")).requestCount, 0);
});

test("[003-AC9] accept opens the profile; reject and remove close it", async () => {
  await follow(ali, closed);
  await follow(vali, closed);
  await decide(closed, ali, true);
  await decide(closed, vali, false);
  assert.equal((await profile(ali, "closed")).canView, true);
  const refused = await profile(vali, "closed");
  assert.deepEqual([refused.followStatus, refused.canView], [null, false]);
  await s.call(closed.id, "DELETE", `/api/follows/followers/${ali.id}`);
  const removed = await profile(ali, "closed");
  assert.deepEqual([removed.followStatus, removed.canView], [null, false]);
});

test("[003-AC10] stranger sees only the head of a private profile", async () => {
  await edit(closed, { bio: "тавсиф", links: ["secret.example"] });
  await addPost(closed);
  const p = await profile(ali, "closed");
  assert.deepEqual(
    [p.canView, p.bio, p.links, p.counts.posts],
    [false, "тавсиф", [], 1],
  );
  for (const path of [
    "followers",
    "following",
    "content/posts",
    "content/reels",
  ])
    assert.equal(
      (await get(ali, `/profiles/${closed.id}/${path}`)).status,
      403,
      path,
    );
});

test("[003-AC11] access ends right after unfollow and a new follow waits again", async () => {
  const post = await addPost(closed);
  await follow(ali, closed);
  await decide(closed, ali, true);
  const path = `/profiles/${closed.id}/content/posts`;
  assert.equal((await get(ali, path)).status, 200);
  await unfollow(ali, closed);
  assert.equal((await get(ali, path)).status, 403);
  assert.equal((await get(ali, `/posts/${post.id}`)).status, 403);
  assert.equal((await follow(ali, closed)).body.status, "PENDING");
});

test("[003-AC12] block ends both follows and hides both sides", async () => {
  const post = await addPost(ali);
  await follow(ali, vali);
  await follow(vali, ali);
  await follow(vali, sami);
  await follow(sami, ali);
  const chat = await s.services.conversations.open(ali.id, vali.id);
  assert.equal((await restrict(ali, vali, { blocked: true })).status, 200);
  assert.equal(
    await s.db.follow.count({
      where: {
        followerId: { in: [ali.id, vali.id] },
        followingId: { in: [ali.id, vali.id] },
      },
    }),
    0,
  );
  // Барои басташуда ҳисоб гӯё вуҷуд надорад.
  for (const path of [`/profiles/by-username/ali`, `/accounts/${ali.id}`])
    assert.equal((await get(vali, path)).status, 404, path);
  for (const path of [
    `/posts/${post.id}`,
    `/media/${post.media[0].id}`,
    `/profiles/${ali.id}/content/posts`,
    `/profiles/${ali.id}/followers`,
  ])
    assert.equal((await get(vali, path)).status, 403, path);
  assert.equal((await follow(vali, ali)).status, 404);
  assert.equal((await follow(ali, vali)).status, 403);
  // Дар рӯйхати дигарон низ ҳамдигарро намебинанд.
  assert.deepEqual(names(await get(ali, `/profiles/${sami.id}/followers`)), []);
  const mine = await profile(ali, "vali");
  assert.deepEqual(
    [mine.restriction.blocked, mine.canView, mine.counts],
    [true, false, null],
  );
  for (const sender of [ali, vali])
    assert.equal(
      (
        await s.call(sender.id, "POST", "/api/messages", {
          conversationId: chat.id,
          clientMessageId: "1",
          body: "салом",
        })
      ).status,
      403,
    );
  assert.deepEqual(names(await get(ali, "/profiles/blocked")), ["vali"]);
  assert.deepEqual(names(await get(vali, "/profiles/blocked")), []);
  await restrict(ali, vali, { blocked: false });
  assert.equal((await profile(vali, "ali")).followStatus, null);
  assert.equal((await follow(vali, ali)).body.status, "ACCEPTED");
});

test("[003-AC12] a follow sent together with a block never stays", async () => {
  for (let i = 0; i < 8; i++) {
    await s.db.restriction.deleteMany();
    await Promise.all([
      follow(vali, ali),
      restrict(ali, vali, { blocked: true }),
      follow(ali, vali),
    ]);
    assert.equal(await s.db.follow.count(), 0);
  }
});

test("[003-AC12] restrict and mute are kept, private and separate", async () => {
  await follow(ali, vali);
  await restrict(ali, vali, { restricted: true });
  await restrict(ali, vali, { mutedPosts: true });
  const p = await profile(ali, "vali");
  assert.deepEqual(p.restriction, {
    blocked: false,
    restricted: true,
    mutedPosts: true,
    mutedStories: false,
  });
  assert.equal(p.followStatus, "ACCEPTED");
  assert.equal((await profile(vali, "ali")).restriction.restricted, false);
  assert.equal((await restrict(ali, ali, { blocked: true })).status, 400);
  assert.equal((await restrict(ali, vali, { blocked: "yes" })).status, 400);
  assert.equal((await restrict(ali, vali, {})).status, 400);
  assert.equal(
    (await restrict(ali, { id: "missing" }, { blocked: true })).status,
    404,
  );
});

test("[003-AC13] direct links to private data give no file address", async () => {
  const post = await addPost(closed, { caption: "махфӣ" });
  for (const path of [
    `/posts/${post.id}`,
    `/media/${post.media[0].id}`,
    `/profiles/${closed.id}/content/posts`,
  ]) {
    const r = await get(ali, path);
    assert.equal(r.status, 403, path);
    const text = JSON.stringify(r.body);
    assert.ok(!text.includes("махфӣ") && !text.includes(post.media[0].id));
  }
});

test("[003-AC14] profile routes are closed without a session", async () => {
  for (const [method, path] of [
    ["GET", "/profiles/by-username/ali"],
    ["GET", "/profiles/blocked"],
    ["PATCH", `/profiles/${ali.id}`],
    ["GET", `/profiles/${ali.id}/followers`],
    ["GET", `/profiles/${ali.id}/content/posts`],
    ["PUT", `/profiles/${ali.id}/pins/posts/x`],
    ["PATCH", `/profiles/${ali.id}/restriction`],
    ["POST", "/follows"],
    ["GET", "/follows/requests"],
    ["DELETE", `/follows/followers/${ali.id}`],
  ])
    assert.equal(
      (await s.call(null, method, `/api${path}`)).status,
      401,
      `${method} ${path}`,
    );
});

test("[003-AC15] a private profile in lists shows only allowed fields", async () => {
  await follow(closed, ali);
  const { items } = (await get(vali, `/profiles/${ali.id}/followers`)).body;
  assert.deepEqual(Object.keys(items[0]).sort(), [
    "avatarMediaId",
    "displayName",
    "followStatus",
    "id",
    "isMe",
    "username",
    "visibility",
  ]);
});

test("[003-AC17] lists are paged and searched, an empty one is not an error", async () => {
  const empty = await get(ali, `/profiles/${ali.id}/followers`);
  assert.deepEqual([empty.status, empty.body.items], [200, []]);
  for (let i = 0; i < 32; i++)
    await follow(await makeAccount(s.db, `fan_${i}`), ali);
  const path = `/profiles/${ali.id}/followers`;
  const first = await get(vali, path);
  const second = await get(vali, `${path}?cursor=${first.body.nextCursor}`);
  assert.deepEqual(
    [first.body.items.length, second.body.items.length, second.body.nextCursor],
    [30, 2, null],
  );
  // Агар охирин шахси саҳифа хориҷ шавад, рӯйхат аз ҳамон ҷо давом мекунад.
  await s.call(
    ali.id,
    "DELETE",
    `/api/follows/followers/${first.body.items.at(-1).id}`,
  );
  const again = await get(vali, `${path}?cursor=${first.body.nextCursor}`);
  assert.deepEqual(names(again), names(second));
  assert.equal((await get(vali, `${path}?cursor=x`)).status, 400);
  assert.equal(new Set([...names(first), ...names(second)]).size, 32);
  assert.deepEqual(names(await get(vali, `${path}?q=FAN_31`)), ["fan_31"]);
  assert.deepEqual(names(await get(vali, `${path}?q=nobody`)), []);
});

test("[003-AC19] unknown username or id is not found and takes no action", async () => {
  const none = { id: "missing" };
  assert.equal((await get(ali, "/profiles/by-username/nobody")).status, 404);
  assert.equal((await get(ali, "/profiles/missing")).status, 404);
  assert.equal((await follow(ali, none)).status, 404);
  assert.equal((await get(ali, "/profiles/missing/followers")).status, 403);
});
