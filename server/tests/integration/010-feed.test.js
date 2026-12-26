import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { startReels } from "../helpers/reels.js";

let w;
let clock = 0;
before(async () => {
  w = await startReels({ now: () => new Date(Date.now() + clock) });
});
after(() => w?.close());

let n = 0;
const person = (visibility) => w.person(`feed${++n}`, visibility);
const page = (who, tab, cursor = "") =>
  w.api(who, "GET", `/reels?tab=${tab}&cursor=${cursor}`);
const ids = ({ reels }) => reels.map(({ id }) => id);

test("[010-AC2] Following: accepted follows only, newest first, without Mute and Hide", async () => {
  const [me, open, waiting, muted, closed] = [
    await person(),
    await person(),
    await person("PRIVATE"),
    await person(),
    await person("PRIVATE"),
  ];
  await w.follow(me, open);
  await w.follow(me, waiting, "PENDING");
  await w.follow(me, muted);
  await w.follow(me, closed);
  await w.db.restriction.create({
    data: { ownerId: me.id, targetId: muted.id, mutedPosts: true },
  });
  const [old, hidden, secret, last] = [
    await w.reel(open),
    await w.reel(open),
    await w.reel(closed),
    await w.reel(open, { inFeed: false }),
  ];
  await w.reel(waiting);
  await w.reel(muted);
  await w.reel(me);
  await w.reel(await person());
  await w.reel(open, { state: "ARCHIVED" });
  await w.reel(open, { state: "DRAFT" });
  await w.api(me, "PUT", `/hidden-posts/${hidden.id}`);
  const seen = await page(me, "following");
  assert.deepEqual(ids(seen), [last.id, secret.id, old.id]);
  assert.equal(seen.reels[0].author.followStatus, "ACCEPTED");
  assert.equal(seen.nextCursor, null);
});

test("[010-AC3] Friends: Reels that friends liked, commented or reposted, the newest action first", async () => {
  const [me, friend, second, onlyFollowed, author, closed] = [
    await person(),
    await person(),
    await person(),
    await person(),
    await person(),
    await person("PRIVATE"),
  ];
  await w.friends(me, friend);
  await w.friends(me, second);
  await w.follow(me, onlyFollowed);
  await w.follow(friend, closed);
  const [liked, commented, reposted, alien, secret, nobody] = [
    await w.reel(author),
    await w.reel(author),
    await w.reel(author),
    await w.reel(author),
    await w.reel(closed),
    await w.reel(author),
  ];
  await w.api(friend, "POST", "/likes", { postId: liked.id });
  await w.api(
    friend,
    "POST",
    "/comments",
    {
      postId: commented.id,
      body: "зебо",
    },
    201,
  );
  await w.api(second, "POST", "/reposts", { postId: reposted.id });
  await w.api(onlyFollowed, "POST", "/likes", { postId: alien.id });
  await w.api(friend, "POST", "/likes", { postId: secret.id });
  await w.api(me, "POST", "/likes", { postId: nobody.id });
  await w.api(second, "POST", "/likes", { postId: liked.id });
  const seen = await page(me, "friends");
  assert.deepEqual(ids(seen), [liked.id, reposted.id, commented.id]);
  assert.equal(seen.reels[0].friends.count, 2);
  assert.deepEqual(
    seen.reels[0].friends.people.map((one) => one.username),
    [second.username, friend.username],
  );
  // Амал бекор шуд: Reel меравад.
  await w.api(second, "DELETE", `/reposts/${reposted.id}`);
  assert.deepEqual(ids(await page(me, "friends")), [liked.id, commented.id]);
});

for (const tab of ["for-you", "following", "friends"])
  test(`[010-AC8] ${tab} is given in parts without repeats, also while new Reels appear`, async () => {
    await w.db.post.deleteMany();
    const [me, author] = [await person(), await person()];
    await w.friends(me, author);
    const add = async () => {
      const reel = await w.reel(author);
      await w.db.like.create({
        data: {
          accountId: author.id,
          postId: reel.id,
          createdAt: reel.createdAt,
        },
      });
      return reel.id;
    };
    const made = [];
    for (let i = 0; i < 15; i++) made.push(await add());
    const seen = [];
    let cursor = "";
    do {
      const part = await page(me, tab, cursor);
      assert.ok(part.reels.length <= 6);
      for (const { id } of part.reels) {
        seen.push(id);
        await w.api(me, "POST", `/reels/${id}/views`, {}, 201);
      }
      cursor = part.nextCursor;
      if (seen.length === 6) await add();
    } while (cursor);
    assert.deepEqual(seen, made.toReversed());
  });

test("[010-AC31] a For You page checks permissions again, and a lost list is made anew", async () => {
  await w.db.post.deleteMany();
  const [me, author] = [await person(), await person()];
  const made = [];
  for (let i = 0; i < 9; i++) made.unshift((await w.reel(author)).id);
  const first = await page(me, "for-you");
  await w.api(author, "POST", `/posts/${made[7]}/archive`);
  const second = await page(me, "for-you", first.nextCursor);
  assert.deepEqual(ids(second), [made[6], made[8]]);
  const stranger = await person();
  assert.equal(
    ids(await page(stranger, "for-you", first.nextCursor)).length,
    6,
    "another person gets an own list",
  );
  clock += 31 * 60_000;
  assert.deepEqual(
    ids(await page(me, "for-you", first.nextCursor)),
    ids(first),
  );
  for (const cursor of ["x", "1_a", `${first.nextCursor}9999`])
    assert.equal(
      await w.status(me, "GET", `/reels?tab=for-you&cursor=${cursor}`),
      400,
    );
  assert.equal(await w.status(me, "GET", "/reels?tab=other"), 400);
});

test("[010-AC38] Search has a Reels filter with only Reels the viewer can open", async () => {
  const [me, author, closed] = [
    await person(),
    await person(),
    await person("PRIVATE"),
  ];
  const reel = await w.reel(author, { caption: "Кӯҳҳои Помир" });
  await w.reel(closed, { caption: "Помир" });
  await w.db.post.create({
    data: {
      authorId: author.id,
      state: "PUBLISHED",
      publishedAt: new Date(),
      caption: "Помир",
    },
  });
  const find = (type) => w.api(me, "GET", `/search?q=помир&type=${type}`);
  assert.deepEqual(
    (await find("reels")).posts.map(({ id }) => id),
    [reel.id],
  );
  assert.deepEqual(
    (await find("posts")).posts.map(({ kind }) => kind),
    ["POST"],
  );
  assert.equal((await find("top")).posts.length, 2);
});
