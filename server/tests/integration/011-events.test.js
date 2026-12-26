import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { startReels } from "../helpers/reels.js";

let w;
before(async () => {
  w = await startReels();
});
after(() => w?.close());

let n = 0;
const person = (visibility) => w.person(`event${++n}`, visibility);
const photo = (author, data) => w.reel(author, { kind: "POST", ...data });
const view = (who, post) =>
  w.api(who, "POST", `/posts/${post.id}/views`, {}, 201);
// Ҷамъи ҳодисаҳо бояд ҳамеша ба шумораи воқеии обуначиён баробар бошад.
const check = async (who) => {
  const events = await w.db.followEvent.findMany({
    where: { followingId: who.id },
  });
  const sum = events.reduce((all, e) => all + (e.gained ? 1 : -1), 0);
  const real = await w.db.follow.count({
    where: { followingId: who.id, status: "ACCEPTED" },
  });
  assert.equal(sum, real);
  return events.length;
};

test("[011-AC10] [011-AC11] [011-AC13] every shown photo and started video is one view, the author's own is not", async () => {
  const [me, a, b, closed] = [
    await person(),
    await person(),
    await person(),
    await person("PRIVATE"),
  ];
  const post = await photo(me);
  for (const who of [a, a, a, b]) assert.ok((await view(who, post)).viewId);
  assert.equal((await view(me, post)).viewId, null);
  const rows = await w.db.postView.findMany({ where: { postId: post.id } });
  assert.equal(rows.length, 4);
  assert.equal(new Set(rows.map((row) => row.accountId)).size, 2);
  // Бе ҳуқуқ тамошо сабт намешавад ва ҷавоб аз маводи номавҷуд фарқ надорад.
  const secret = await photo(closed);
  assert.deepEqual(await w.code(a, "POST", `/posts/${secret.id}/views`, {}), [
    403,
    "FORBIDDEN",
  ]);
  assert.deepEqual(await w.code(a, "POST", "/posts/none/views", {}), [
    403,
    "FORBIDDEN",
  ]);
  assert.equal(await w.db.postView.count({ where: { postId: secret.id } }), 0);
});

test("[011-AC12] every opening of a Story counts, the list of viewers keeps each person once", async () => {
  const [me, a, b] = [await person(), await person(), await person()];
  const story = await w.db.story.create({
    data: {
      authorId: me.id,
      postId: (await photo(me)).id,
      state: "PUBLISHED",
      publishedAt: new Date(),
      expiresAt: new Date(Date.now() + 60_000_000),
    },
  });
  for (const who of [a, a, b, me])
    await w.api(who, "PUT", `/stories/${story.id}/view`, {});
  assert.equal(await w.db.storyOpen.count({ where: { storyId: story.id } }), 3);
  assert.equal(await w.db.storyView.count({ where: { storyId: story.id } }), 2);
});

test("[011-AC14] [012-AC26] photo views change neither Watch History nor the taste score nor For You", async () => {
  const [me, author] = [await person(), await person()];
  // Акс: тамошои пости як видео аз 012 сар карда хол медиҳад (012-ranking).
  const post = await w.post(author, { topics: ["FOOD"] });
  const newer = async (topic) => w.reel(author, { topics: [topic] });
  const food = await newer("FOOD");
  const cars = await newer("CARS");
  const order = async () => {
    const { reels } = await w.api(me, "GET", "/reels?tab=for-you");
    return reels
      .map((reel) => reel.id)
      .filter((id) => [food.id, cars.id].includes(id));
  };
  assert.deepEqual(await order(), [cars.id, food.id]);
  // Такрори пост, ки барои Reel +3 медиҳад, ин ҷо тартибро иваз намекунад.
  await view(me, post);
  await view(me, post);
  assert.deepEqual(await order(), [cars.id, food.id]);
  assert.deepEqual((await w.api(me, "GET", "/reels/history")).items, []);
  await w.api(me, "POST", `/reels/${food.id}/views`, {}, 201);
  const { items } = await w.api(me, "GET", "/reels/history");
  assert.deepEqual(
    items.map((item) => item.reel.id),
    [food.id],
  );
  await w.api(me, "DELETE", "/reels/history");
  const left = await w.db.postView.findMany({ where: { accountId: me.id } });
  assert.deepEqual(
    left.map((row) => [row.postId === food.id, row.historyHidden]).sort(),
    [
      [false, false],
      [false, false],
      [true, true],
    ],
  );
});

test("[011-AC18] every way to start or end a follow is recorded once", async () => {
  const [me, a, b, c] = [
    await person(),
    await person(),
    await person(),
    await person(),
  ];
  const follow = (who) =>
    w.api(who, "POST", "/follows", { followingId: me.id });
  await follow(a);
  await follow(a); // такрор
  await follow(b);
  await follow(c);
  assert.equal(await check(me), 3);
  // Ду қатъи ҳамзамон як қатъ аст.
  await Promise.all([1, 2].map(() => w.api(a, "DELETE", `/follows/${me.id}`)));
  assert.equal(await check(me), 4);
  await w.api(me, "DELETE", `/follows/followers/${b.id}`);
  await w.api(me, "PATCH", `/profiles/${c.id}/restriction`, { blocked: true });
  assert.equal(await check(me), 6);

  const closed = await person("PRIVATE");
  const ask = (who) =>
    w.api(who, "POST", "/follows", { followingId: closed.id });
  const decide = (who, accepted) =>
    w.api(closed, "PATCH", "/follows/decision", {
      followerId: who.id,
      accepted,
    });
  for (const who of [a, b, c]) await ask(who);
  assert.equal(await check(closed), 0);
  await decide(a, true);
  await decide(b, false);
  assert.equal(await check(closed), 1);
  await w.api(c, "DELETE", `/follows/${closed.id}`); // дархост бекор шуд
  assert.equal(await check(closed), 1);
  await ask(b);
  await w.api(closed, "PATCH", `/accounts/${closed.id}/visibility`, {
    visibility: "PUBLIC",
  });
  assert.equal(await check(closed), 2);
});

test("[011-AC22] a follow from the player remembers its Reel, a wrong source is ignored", async () => {
  const [me, other] = [await person(), await person()];
  const [mine, foreign] = [await w.reel(me), await w.reel(other)];
  const source = async (fromPostId) => {
    const fan = await person();
    await w.api(fan, "POST", "/follows", { followingId: me.id, fromPostId });
    const event = await w.db.followEvent.findFirst({
      where: { followerId: fan.id },
    });
    return event.postId;
  };
  assert.equal(await source(mine.id), mine.id);
  for (const wrong of [foreign.id, "none", 5, undefined, (await photo(me)).id])
    assert.equal(await source(wrong), null);
});

test("[011-AC19] profile visits are counted only for Business, never the owner's", async () => {
  const [me, plain, closed, a, blocked] = [
    await person(),
    await person(),
    await person("PRIVATE"),
    await person(),
    await person(),
  ];
  await w.api(me, "POST", "/business", { category: "SHOP" });
  await w.api(me, "PATCH", `/profiles/${blocked.id}/restriction`, {
    blocked: true,
  });
  const visit = (who, target, status = 201) =>
    w.api(who, "POST", `/profiles/${target.id}/views`, {}, status);
  assert.equal((await visit(a, me)).counted, true);
  assert.equal((await visit(a, me)).counted, true);
  assert.equal((await visit(me, me)).counted, false);
  assert.equal((await visit(a, plain)).counted, false);
  assert.equal((await visit(a, closed)).counted, false);
  await visit(blocked, me, 404);
  await visit(a, { id: "none" }, 404);
  const rows = await w.db.profileView.findMany();
  assert.deepEqual(
    rows.map((row) => [row.profileId, row.viewerId]),
    [
      [me.id, a.id],
      [me.id, a.id],
    ],
  );
});
