import test, { after, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createExportService } from "../../src/services/dataExport.js";
import { PASSWORD, startSite } from "../helpers/browser.js";

const DAY = 86_400;
let s;
let ali;
let vali;
let me;
let viewer;
before(async () => {
  s = await startSite();
});
after(() => s?.close());
beforeEach(async () => {
  await s.reset();
  ali = await s.account("ali");
  vali = await s.account("vali");
  me = s.browser();
  viewer = s.browser();
  await me.login("ali");
  await viewer.login("vali");
});
const post = (author, data = {}) =>
  s.db.post.create({
    data: {
      authorId: author.id,
      state: "PUBLISHED",
      publishedAt: new Date(),
      ...data,
    },
  });
const at = (minutes) => new Date(Date.UTC(2026, 0, 1, 0, minutes));
const like = (postId, accountId, createdAt) =>
  s.db.like.create({ data: { postId, accountId, createdAt } });
const comment = (postId, authorId, body, data = {}) =>
  s.db.comment.create({ data: { postId, authorId, body, ...data } });
const activity = async (browser, kind, cursor) =>
  (
    await browser.get(
      `/settings/activity/${kind}${cursor ? `?cursor=${cursor}` : ""}`,
    )
  ).body;

test("[005-AC34] own likes and comments come newest first with a link to the post or Reel", async () => {
  const first = await post(vali, { caption: "аввал" });
  const reel = await post(vali, { kind: "REEL", inFeed: false });
  await like(first.id, ali.id, at(1));
  await like(reel.id, ali.id, at(2));
  await like(first.id, vali.id, at(3));
  await comment(first.id, ali.id, "кӯҳна", { createdAt: at(1) });
  await comment(reel.id, ali.id, "нав", { createdAt: at(2) });
  await comment(first.id, vali.id, "аз дигар", { createdAt: at(3) });

  const likes = await activity(me, "likes");
  assert.deepEqual(
    likes.items.map((item) => [item.post.id, item.post.kind, item.text]),
    [
      [reel.id, "REEL", null],
      [first.id, "POST", "аввал"],
    ],
  );
  assert.equal(likes.items[0].post.username, "vali");
  assert.equal(likes.nextCursor, null);
  const comments = await activity(me, "comments");
  assert.deepEqual(
    comments.items.map((item) => item.text),
    ["нав", "кӯҳна"],
  );
});

test("[005-AC34] a lost post shows neither its file, text nor author, and comes back", async () => {
  const target = await post(vali, { caption: "махфӣ" });
  await like(target.id, ali.id);
  await comment(target.id, ali.id, "шарҳи ман");
  await s.db.account.update({
    where: { id: vali.id },
    data: { visibility: "PRIVATE" },
  });
  for (const kind of ["likes", "comments"]) {
    const answer = await activity(me, kind);
    assert.deepEqual(
      [answer.items.length, answer.items[0].post, answer.items[0].text],
      [1, null, null],
      kind,
    );
    const text = JSON.stringify(answer);
    for (const secret of ["махфӣ", "шарҳи ман", "vali", target.id])
      assert.ok(!text.includes(secret), `${kind}: ${secret}`);
  }
  await s.db.account.update({
    where: { id: vali.id },
    data: { visibility: "PUBLIC" },
  });
  assert.equal((await activity(me, "comments")).items[0].text, "шарҳи ман");
});

test("[005-AC34] pages follow each other without gaps or repeats, even at one moment", async () => {
  const target = await post(vali);
  await s.db.comment.createMany({
    data: Array.from({ length: 45 }, (_, i) => ({
      postId: target.id,
      authorId: ali.id,
      body: String(i),
      createdAt: at(Math.floor(i / 10)),
    })),
  });
  const seen = [];
  let cursor = null;
  do {
    const page = await activity(me, "comments", cursor);
    seen.push(...page.items.map((item) => item.id));
    cursor = page.nextCursor;
  } while (cursor);
  assert.equal(seen.length, 45);
  assert.equal(new Set(seen).size, 45);
});

test("[005-AC48] the activity is closed without a session, others get only their own", async () => {
  const target = await post(vali);
  await like(target.id, ali.id);
  assert.equal((await s.browser().get("/settings/activity/likes")).status, 401);
  assert.deepEqual((await activity(viewer, "likes")).items, []);
  assert.equal((await me.get("/settings/activity/saves")).status, 404);
  assert.equal((await me.get("/settings/activity/constructor")).status, 404);
  assert.equal((await me.get("/settings/activity/likes?cursor=x")).status, 400);
});

test("[005-AC47] final deletion removes comments, reposts, saves and reports, the counts follow", async () => {
  const own = await post(vali);
  const his = await post(ali);
  const row = { postId: own.id, accountId: ali.id };
  const parent = await comment(own.id, ali.id, "салом");
  await comment(own.id, vali.id, "ҷавоб", { parentId: parent.id });
  const stays = await comment(own.id, vali.id, "мемонад");
  await s.db.commentLike.create({
    data: { commentId: stays.id, accountId: ali.id },
  });
  await s.db.repost.create({ data: row });
  await s.db.save.create({ data: row });
  await s.db.collection.create({
    data: {
      accountId: ali.id,
      name: "м",
      items: { create: { postId: own.id } },
    },
  });
  await s.db.save.create({ data: { postId: his.id, accountId: vali.id } });
  const report = { kind: "POST", targetId: "x", reason: "SPAM" };
  await s.db.report.create({ data: { ...report, reporterId: ali.id } });
  await s.db.report.create({ data: { ...report, reporterId: vali.id } });
  const counts = async () => {
    const { body } = await viewer.get(`/posts/${own.id}`);
    return [body.commentCount, body.repostCount];
  };
  assert.deepEqual(await counts(), [3, 1]);

  await me.post("/security/delete", { password: PASSWORD });
  await me.post("/security/delete/confirm");
  assert.deepEqual(await counts(), [1, 0], "hidden at once");
  assert.equal(await s.db.comment.count(), 3, "kept for 30 days");
  s.wait(31 * DAY);
  await s.removal.sweep();
  assert.deepEqual(await counts(), [1, 0]);
  assert.deepEqual(
    (await s.db.comment.findMany()).map(({ body }) => body),
    ["мемонад"],
  );
  for (const model of [
    "commentLike",
    "repost",
    "collection",
    "collectionItem",
    "save",
  ])
    assert.equal(await s.db[model].count(), 0, model);
  assert.deepEqual(
    (await s.db.report.findMany()).map(({ reporterId }) => reporterId),
    [vali.id],
    "reports of others stay",
  );
});

test("[005-AC31] the archive has own comments, reposts and saves, not those of others", async () => {
  const target = await post(vali);
  const row = { postId: target.id, accountId: ali.id };
  await comment(target.id, ali.id, "шарҳи ман");
  await comment(target.id, vali.id, "аз дигар");
  await s.db.repost.create({ data: { ...row, note: "бинед" } });
  await s.db.save.create({ data: row });
  await s.db.collection.create({
    data: {
      accountId: ali.id,
      name: "Сафар",
      items: { create: { postId: target.id } },
    },
  });
  const service = createExportService({
    db: s.db,
    storage: s.storage,
    now: () => new Date(),
  });
  const { ticket } = await service.start(ali.id);
  const { stream } = await service.part(ali.id, ticket, "1");
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  const text = Buffer.concat(chunks).toString("utf8");
  assert.ok(!text.includes("аз дигар"));
  const data = JSON.parse(
    text.slice(text.indexOf("{"), text.lastIndexOf("\n}") + 2),
  );
  assert.deepEqual(
    [data.comments[0].text, data.reposts[0].note, data.saved[0].collections],
    ["шарҳи ман", "бинед", ["Сафар"]],
  );
});
