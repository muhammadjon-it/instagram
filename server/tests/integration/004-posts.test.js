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

test("[004-AC4] [004-AC16] files keep the order the author chose", async () => {
  const [a, b, c] = await puts(ali, 3);
  const made = await create(ali, [c, a, b]);
  assert.equal(made.status, 201);
  // [004-AC16] вақти нашр баъди коркард гузошта мешавад, на ҳангоми сохтан.
  assert.equal(made.body.publishedAt, null);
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
  const broken = await create(ali, [await put(ali)], { caption: "a\u0000b" });
  assert.deepEqual(
    [broken.status, broken.body.code],
    [400, "VALIDATION_FAILED"],
  );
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

const patch = (user, id, body) =>
  s.call(user.id, "PATCH", `/api/posts/${id}`, body);
const remove = (user, id) => s.call(user.id, "DELETE", `/api/posts/${id}`);
const retry = (user, id) => s.call(user.id, "POST", `/api/posts/${id}/retry`);
const pending = async (user) =>
  (await s.call(user.id, "GET", "/api/posts/pending")).body.posts;
const published = async (data) => {
  const { body } = await create(ali, [await put(ali)], data);
  await s.pipeline.idle();
  return body.id;
};
// Пости ноком: коркарди файлаш шикаст.
const failed = async () => {
  const id = await published();
  await s.db.post.update({
    where: { id },
    data: { state: "FAILED", publishedAt: null },
  });
  await s.db.media.updateMany({
    where: { postId: id },
    data: { state: "FAILED", failureCode: "MEDIA_PROCESSING_FAILED" },
  });
  return id;
};
const filesOf = async (id) =>
  (await s.db.media.findMany({ where: { postId: id } }))
    .flatMap((m) => [m.objectKey, m.displayKey])
    .filter(Boolean);
const exists = (key) =>
  s.storage.size(key).then(
    () => true,
    () => false,
  );
const gone = async (keys) => {
  for (let i = 0; i < 100; i += 1) {
    if (!(await Promise.all(keys.map(exists))).includes(true)) return true;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  return false;
};

test("[004-AC13] the author edits the caption and nothing else", async () => {
  const id = await published({ caption: "аввал" });
  const saved = await patch(ali, id, { caption: "нав\nсатр" });
  assert.deepEqual([saved.status, saved.body.caption], [200, "нав\nсатр"]);
  assert.equal((await read(ali, id)).caption, "нав\nсатр");
  const long = await patch(ali, id, { caption: "a".repeat(2201) });
  assert.equal(long.body.fieldErrors.caption.code, "TOO_LONG");
  for (const body of [
    {},
    { caption: "x", media: [] },
    { caption: "x", aspect: 1 },
  ])
    assert.equal((await patch(ali, id, body)).status, 400);
  assert.equal((await read(ali, id)).caption, "нав\nсатр");
  assert.equal((await patch(ali, id, { caption: "" })).body.caption, null);
});

test("[004-AC14] deleting removes the post, its rows and its files", async () => {
  const id = await published();
  const keys = await filesOf(id);
  assert.ok(keys.length);
  const [{ id: mediaId }] = (await read(ali, id)).media;
  const done = await remove(ali, id);
  assert.deepEqual([done.status, done.body], [200, { id }]);
  assert.equal(await s.db.media.count({ where: { postId: id } }), 0);
  assert.ok(await gone(keys));
  for (const url of [`/api/posts/${id}`, `/api/media/${mediaId}`])
    assert.equal((await s.call(ali.id, "GET", url)).status, 403);
  assert.equal((await remove(ali, id)).status, 403);
});

test("[004-AC14] a post deleted during processing leaves no files", async () => {
  let release;
  let started;
  const running = new Promise((resolve) => (started = resolve));
  const other = await startStack({
    db: s.db,
    root: s.root,
    optimize: async ({ output }) => {
      const { writeFile } = await import("node:fs/promises");
      await writeFile(output, "copy");
      started();
      await new Promise((resolve) => (release = resolve));
      return { mimeType: "image/webp", byteSize: 4, width: 1, height: 1 };
    },
  });
  const { readdir } = await import("node:fs/promises");
  const id = await put(ali);
  const before = (await readdir(s.root)).length;
  const made = await other.call(ali.id, "POST", "/api/posts", {
    media: [{ id }],
  });
  await running;
  assert.equal(
    (await other.call(ali.id, "DELETE", `/api/posts/${made.body.id}`)).status,
    200,
  );
  release();
  await other.pipeline.idle();
  assert.equal((await readdir(s.root)).length, before - 1);
  await other.close({ keep: true });
});

test("[004-AC10] only the author gets the list of unfinished posts", async () => {
  const id = await failed();
  await published();
  assert.deepEqual(
    (await pending(ali)).map((p) => [p.id, p.state]),
    [[id, "FAILED"]],
  );
  assert.deepEqual(await pending(vali), []);
  await remove(ali, id);
  assert.deepEqual(await pending(ali), []);
});

test("[004-AC11] retry processes the stored files again", async () => {
  const id = await failed();
  const again = await retry(ali, id);
  assert.deepEqual([again.status, again.body.state], [202, "PROCESSING"]);
  await s.pipeline.idle();
  const post = await read(ali, id);
  assert.equal(post.state, "PUBLISHED");
  assert.ok(post.publishedAt);
  // Такрор барои пости тайёр ҳеҷ чизро иваз намекунад.
  assert.equal((await retry(ali, id)).body.state, "PUBLISHED");
});

test("[004-AC15] a stranger cannot edit, delete or retry", async () => {
  const id = await failed();
  const before = await s.db.post.findUnique({ where: { id } });
  for (const act of [
    () => patch(vali, id, { caption: "x" }),
    () => remove(vali, id),
    () => retry(vali, id),
  ])
    assert.equal((await act()).status, 403);
  assert.deepEqual(await s.db.post.findUnique({ where: { id } }), before);
  await remove(ali, id);
});

test("[004-AC28] every unavailable post gets the same answer", async () => {
  const answer = async (url) => {
    const { status, body } = await s.call(vali.id, "GET", url);
    delete body.requestId;
    return { status, body };
  };
  const id = await published({ caption: "махфӣ" });
  const mediaId = (await read(ali, id)).media[0].id;
  const none = await answer("/api/posts/nothing");
  assert.equal(none.status, 403);
  const closed = async (name) => {
    assert.deepEqual(await answer(`/api/posts/${id}`), none, name);
    assert.deepEqual(await answer(`/api/media/${mediaId}`), none, name);
  };
  assert.equal((await answer(`/api/posts/${id}`)).status, 200);
  for (const state of ["PROCESSING", "FAILED", "ARCHIVED"]) {
    await s.db.post.update({ where: { id }, data: { state } });
    await closed(state);
    assert.equal((await read(ali, id)).state, state);
  }
  await s.db.post.update({ where: { id }, data: { state: "PUBLISHED" } });
  const setVisibility = (visibility) =>
    s.db.account.update({ where: { id: ali.id }, data: { visibility } });
  await setVisibility("PRIVATE");
  await closed("private");
  await setVisibility("PUBLIC");
  const restriction = (blocked) =>
    s.call(ali.id, "PATCH", `/api/profiles/${vali.id}/restriction`, {
      blocked,
    });
  await restriction(true);
  await closed("blocked");
  await restriction(false);
  await remove(ali, id);
  await closed("deleted");
});
