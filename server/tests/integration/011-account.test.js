import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { startReels } from "../helpers/reels.js";

let w;
before(async () => {
  w = await startReels();
});
after(() => w?.close());

test("[011-AC25] a removed account leaves no contact or visits; for others it is a lost follower", async () => {
  const [me, gone] = [await w.person("stays"), await w.person("leaves")];
  for (const who of [me, gone])
    await w.api(who, "POST", "/business", {
      category: "SHOP",
      phone: "+992901234567",
    });
  const post = await w.reel(me, { kind: "POST" });
  const story = await w.db.story.create({
    data: {
      authorId: me.id,
      postId: post.id,
      state: "PUBLISHED",
      expiresAt: new Date(Date.now() + 60_000_000),
    },
  });
  await w.api(gone, "POST", `/posts/${post.id}/views`, {}, 201);
  await w.api(gone, "PUT", `/stories/${story.id}/view`, {});
  await w.api(gone, "POST", `/profiles/${me.id}/views`, {}, 201);
  await w.api(me, "POST", `/profiles/${gone.id}/views`, {}, 201);
  await w.api(gone, "POST", "/follows", { followingId: me.id });
  await w.api(me, "POST", "/follows", { followingId: gone.id });
  await w.db.postShare.create({
    data: { accountId: gone.id, postId: post.id },
  });
  await w.db.account.update({
    where: { id: gone.id },
    data: { state: "DELETING", deleteAt: new Date(0) },
  });
  await w.s.removal.sweep();

  const row = await w.db.account.findUnique({
    where: { id: gone.id },
    include: { business: true },
  });
  assert.deepEqual(
    [row.state, row.accountType, row.business],
    ["DELETED", "PERSONAL", null],
  );
  for (const model of ["postView", "storyOpen", "profileView", "postShare"])
    assert.equal(await w.db[model].count(), 0, model);
  const events = await w.db.followEvent.findMany({
    orderBy: { createdAt: "asc" },
  });
  assert.deepEqual(
    events.map((e) => [e.followingId, e.gained]),
    [
      [me.id, true],
      [me.id, false],
    ],
  );
});
