import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { startStack, makeAccount, makeImage } from "../helpers/env.js";

let s;
let ali;
let vali;
let image;
before(async () => {
  s = await startStack();
  ali = await makeAccount(s.db, "p_ali");
  vali = await makeAccount(s.db, "p_vali");
  image = await makeImage(30, 20);
});
after(() => s?.close());

const put = async (user, bytes = image, kind = "post-image") =>
  (await s.put(user.id, kind, "image/jpeg", bytes)).id;
const puts = async (user, count) => {
  const ids = [];
  for (let i = 0; i < count; i += 1) ids.push(await put(user));
  return ids;
};
const create = (user, ids, data = {}, headers = {}) =>
  s.call(
    user.id,
    "POST",
    "/api/posts",
    { media: ids.map((id) => ({ id })), ...data },
    headers,
  );
const read = async (user, id) =>
  (await s.call(user.id, "GET", `/api/posts/${id}`)).body;
const postCount = () => s.db.post.count();

test("[004-AC3] the server takes 1 to 20 files", async () => {
  const before = await postCount();
  const none = await create(ali, []);
  assert.deepEqual([none.status, none.body.code], [400, "VALIDATION_FAILED"]);
  const many = await puts(ali, 21);
  const tooMany = await create(ali, many);
  assert.equal(tooMany.status, 400);
  assert.equal(tooMany.body.fieldErrors.media.code, "MAX");
  assert.equal(await postCount(), before);
  const full = await create(ali, many.slice(0, 20));
  assert.equal(full.status, 201);
  assert.equal(full.body.media.length, 20);
});

test("[004-AC4] files keep the order the author chose", async () => {
  const [a, b, c] = await puts(ali, 3);
  const made = await create(ali, [c, a, b]);
  assert.equal(made.status, 201);
  await s.pipeline.idle();
  const post = await read(ali, made.body.id);
  assert.equal(post.state, "PUBLISHED");
  assert.ok(post.publishedAt);
  assert.deepEqual(
    post.media.map((m) => m.id),
    [c, a, b],
  );
  assert.equal(post.author.username, "p_ali");
  const grid = await s.call(
    vali.id,
    "GET",
    `/api/profiles/${ali.id}/content/posts`,
  );
  const item = grid.body.items.find((p) => p.id === made.body.id);
  assert.deepEqual(
    item.media.map((m) => m.id),
    [c, a, b],
  );
});

test("[004-AC6] [004-AC5] ratio and crop are stored; the default ratio stays inside 4:5 and 1.91:1", async () => {
  const wide = await create(ali, [await put(ali, await makeImage(400, 100))]);
  assert.equal(wide.body.aspect, 1.91);
  const tall = await create(ali, [await put(ali, await makeImage(100, 400))]);
  assert.equal(tall.body.aspect, 0.8);
  const normal = await create(ali, [await put(ali)]);
  assert.equal(normal.body.aspect, 1.5);
  const id = await put(ali);
  const chosen = await s.call(ali.id, "POST", "/api/posts", {
    aspect: 1,
    media: [{ id, x: 0, y: 1, zoom: 2 }],
  });
  assert.equal(chosen.body.aspect, 1);
  const row = await s.db.media.findUnique({ where: { id } });
  assert.deepEqual(
    [row.position, row.cropX, row.cropY, row.cropZoom],
    [0, 0, 1, 2],
  );
  for (const bad of [
    { aspect: 0.5 },
    { aspect: "1" },
    { media: [{ id: await put(ali), x: 2 }] },
    { media: [{ id: await put(ali), zoom: 0.5 }] },
  ]) {
    const r = await s.call(ali.id, "POST", "/api/posts", {
      media: [{ id: await put(ali) }],
      ...bad,
    });
    assert.equal(r.status, 400, JSON.stringify(bad));
  }
});

test("[004-AC6] a caption holds 2200 characters, an emoji is one, lines stay", async () => {
  const family = "👨‍👩‍👧";
  const full = `${family.repeat(2199)}я`;
  const ok = await create(ali, [await put(ali)], { caption: full });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.caption, full);
  const long = await create(ali, [await put(ali)], { caption: `${full}!` });
  assert.equal(long.status, 400);
  assert.equal(long.body.fieldErrors.caption.code, "TOO_LONG");
  const lines = await create(ali, [await put(ali)], {
    caption: "як\r\nду\n\nсе",
  });
  assert.equal(lines.body.caption, "як\nду\n\nсе");
  const empty = await create(ali, [await put(ali)], { caption: "" });
  assert.equal(empty.status, 201);
  assert.equal(empty.body.caption, null);
});

test("[004-AC12] a repeated publication makes one post", async () => {
  const id = await put(ali);
  const before = await postCount();
  const all = await Promise.all(
    Array.from({ length: 8 }, () =>
      create(ali, [id], {}, { "idempotency-key": "once" }),
    ),
  );
  assert.deepEqual([...new Set(all.map((r) => r.status))], [201]);
  assert.equal(await postCount(), before + 1);
  const again = await create(ali, [id], { caption: "дигар" });
  assert.deepEqual(
    [again.status, again.body.code],
    [409, "MEDIA_ALREADY_USED"],
  );
  assert.equal(again.body.fieldErrors.media.postId, all[0].body.id);
  assert.equal(await postCount(), before + 1);
});

test("[004-AC15] only own, fresh post files make a post", async () => {
  const before = await postCount();
  const mine = await put(ali);
  assert.equal((await create(vali, [mine])).status, 403);
  const story = await put(ali, image, "story");
  assert.equal((await create(ali, [story])).status, 400);
  const queued = (await s.upload(ali.id, "post-image", "image/jpeg", image)).id;
  const used = await create(ali, [queued]);
  assert.deepEqual([used.status, used.body.code], [409, "MEDIA_ALREADY_USED"]);
  const empty = await s.call(ali.id, "POST", "/api/uploads/init", {
    kind: "post-image",
    mimeType: "image/jpeg",
    byteSize: image.length,
  });
  const missing = await create(ali, [empty.body.id]);
  assert.deepEqual(
    [missing.status, missing.body.code],
    [409, "UPLOAD_INCOMPLETE"],
  );
  assert.equal(await postCount(), before);
  const row = await s.db.media.findUnique({ where: { id: mine } });
  assert.deepEqual([row.postId, row.queuedAt], [null, null]);
});
