import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir, writeFile, mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  startStack,
  makeAccount,
  makeImage,
  makeVideo,
  withOrientation,
  openTestDb,
} from "../helpers/env.js";
import { probeImage, probeMedia } from "../../src/media/probe.js";
import { optimizeMedia } from "../../src/media/optimize.js";

let s;
let ali;
let dir;
before(async () => {
  s = await startStack();
  ali = await makeAccount(s.db, "media_ali");
  dir = await mkdtemp(path.join(os.tmpdir(), "instagram-fixtures-"));
});
after(async () => {
  await s?.close();
  if (dir) await rm(dir, { recursive: true, force: true });
});

test("[001-AC5] photo gets a smaller upright copy", async () => {
  const bytes = withOrientation(await makeImage(1600, 1000, { quality: 2 }), 6);
  const up = await s.upload(ali.id, "post-image", "image/jpeg", bytes);
  assert.equal(up.status, 202);
  await s.pipeline.idle();
  const row = await s.db.media.findUnique({ where: { id: up.id } });
  assert.equal(row.state, "PUBLISHED");
  assert.ok(row.displayByteSize < row.byteSize);
  assert.deepEqual([row.width, row.height], [1000, 1600]);
  const res = await fetch(`${s.base}/api/media/${up.id}`, {
    headers: { "x-test-user": ali.id },
  });
  assert.equal(res.headers.get("content-type"), "image/webp");
  const copy = path.join(dir, "copy.webp");
  await writeFile(copy, Buffer.from(await res.arrayBuffer()));
  const meta = await probeImage(copy, "webp");
  assert.ok(meta.height > meta.width && meta.orientation === 1);
});

test("[001-AC5] original is served when the copy is not smaller", async () => {
  const bytes = await makeImage(8, 8, { format: "webp" });
  const up = await s.upload(ali.id, "post-image", "image/webp", bytes);
  await s.pipeline.idle();
  const row = await s.db.media.findUnique({ where: { id: up.id } });
  assert.deepEqual([row.state, row.displayKey], ["PUBLISHED", null]);
  const res = await fetch(`${s.base}/api/media/${up.id}`, {
    headers: { "x-test-user": ali.id },
  });
  assert.deepEqual(Buffer.from(await res.arrayBuffer()), bytes);
});

test("[001-AC4] [001-AC5] MOV video keeps its length, sound and direction", async () => {
  const file = await makeVideo(dir, "v.mov", [
    "-f",
    "lavfi",
    "-i",
    "testsrc=size=360x640:rate=25",
    "-f",
    "lavfi",
    "-i",
    "sine=frequency=440",
    "-t",
    "2",
    "-c:v",
    "libx264",
    "-qp",
    "0",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
  ]);
  const up = await s.upload(
    ali.id,
    "reel",
    "video/quicktime",
    await readFile(file),
    2000,
  );
  assert.equal(up.status, 202, JSON.stringify(up));
  await s.pipeline.idle();
  const row = await s.db.media.findUnique({ where: { id: up.id } });
  assert.equal(row.state, "PUBLISHED");
  assert.equal(row.displayMimeType, "video/mp4");
  const out = await probeMedia(s.storage.pathOf(row.displayKey));
  assert.ok(Math.abs(out.durationMs - 2000) < 300);
  assert.equal(out.hasAudio, true);
  assert.deepEqual([out.width, out.height], [360, 640]);
});

test("[001-AC5] audio is compressed and keeps its length", async () => {
  const file = await makeVideo(dir, "a.wav", [
    "-f",
    "lavfi",
    "-i",
    "sine=frequency=440",
    "-t",
    "3",
  ]);
  const up = await s.upload(
    ali.id,
    "audio",
    "audio/wav",
    await readFile(file),
    3000,
  );
  assert.equal(up.status, 202, JSON.stringify(up));
  await s.pipeline.idle();
  const row = await s.db.media.findUnique({ where: { id: up.id } });
  assert.equal(row.displayMimeType, "audio/mp4");
  const copy = await probeMedia(s.storage.pathOf(row.displayKey));
  assert.ok(Math.abs(copy.durationMs - 3000) < 300);
});

test("[001-AC4] the real content is checked, not the declared one", async () => {
  const before = (await readdir(s.root)).length;
  const fake = await s.upload(
    ali.id,
    "post-image",
    "image/jpeg",
    Buffer.from("#EXTM3U\nfile:///etc/passwd\n"),
  );
  assert.deepEqual([fake.status, fake.body.code], [400, "MEDIA_INVALID"]);
  const long = await makeVideo(dir, "long.mp4", [
    "-f",
    "lavfi",
    "-i",
    "color=size=64x64:rate=5",
    "-t",
    "62",
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
  ]);
  const story = await s.upload(
    ali.id,
    "story",
    "video/mp4",
    await readFile(long),
    1000,
  );
  assert.deepEqual(
    [story.status, story.body.code],
    [400, "MEDIA_DURATION_LIMIT"],
  );
  assert.equal(
    (await readdir(s.root)).length,
    before,
    "файли радшуда намемонад",
  );
});

test("[001-AC4] a body longer than declared is refused", async () => {
  const init = await s.call(ali.id, "POST", "/api/uploads/init", {
    kind: "avatar",
    mimeType: "image/png",
    byteSize: 10,
  });
  const put = await fetch(`${s.base}/api/uploads/${init.body.id}/content`, {
    method: "PUT",
    headers: { "x-test-user": ali.id },
    body: Buffer.alloc(5000),
  });
  assert.deepEqual(
    [put.status, (await put.json()).code],
    [400, "MEDIA_SIZE_MISMATCH"],
  );
});

test("[001-AC6] [001-AC8] failed processing publishes nothing and Retry finishes the post", async (t) => {
  let broken = true;
  let postCreated;
  const gate = new Promise((resolve) => {
    postCreated = resolve;
  });
  const f = await startStack({
    db: s.db,
    root: s.root,
    optimize: async (...a) => {
      await gate;
      if (broken) throw new Error("codec /secret/path");
      return optimizeMedia(...a);
    },
  });
  t.after(() => f.close({ keep: true }));
  const up = await f.put(
    ali.id,
    "post-image",
    "image/jpeg",
    await makeImage(400, 400),
  );
  const post = await f.call(ali.id, "POST", "/api/posts", {
    caption: "retry",
    media: [{ id: up.id }],
  });
  assert.deepEqual([post.status, post.body.state], [201, "PROCESSING"]);
  postCreated();
  await f.pipeline.idle();
  assert.equal(
    (await f.call(ali.id, "GET", `/api/posts/${post.body.id}`)).body.state,
    "FAILED",
  );
  const viewer = await makeAccount(s.db, "media_viewer");
  assert.equal(
    (await f.call(viewer.id, "GET", `/api/posts/${post.body.id}`)).status,
    403,
  );
  const status = await f.call(ali.id, "GET", `/api/uploads/${up.id}`);
  assert.deepEqual(
    [status.body.state, status.body.failureCode, status.body.canRetry],
    ["FAILED", "MEDIA_PROCESSING_FAILED", true],
  );
  assert.ok(!f.logs.join("").includes("/secret/path"));
  broken = false;
  assert.equal(
    (await f.call(viewer.id, "POST", `/api/uploads/${up.id}/retry`)).status,
    403,
  );
  assert.equal(
    (await f.call(ali.id, "POST", `/api/uploads/${up.id}/retry`)).status,
    202,
  );
  await f.pipeline.idle();
  assert.equal(
    (await f.call(viewer.id, "GET", `/api/posts/${post.body.id}`)).body.state,
    "PUBLISHED",
  );
});

test("[001-AC8] story and reel move from processing to published", async () => {
  for (const [kind, url] of [
    ["story", "/api/stories"],
    ["reel", "/api/reels"],
  ]) {
    const file = await makeVideo(dir, `${kind}.mp4`, [
      "-f",
      "lavfi",
      "-i",
      "testsrc=size=64x64:rate=5",
      "-t",
      "1",
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
    ]);
    // Story файли ба навбат гузошташударо мегирад, Reel онро худаш мегузорад (010).
    const init = await s[kind === "reel" ? "put" : "upload"](
      ali.id,
      kind,
      "video/mp4",
      await readFile(file),
      1000,
    );
    const made = await s.call(ali.id, "POST", url, { mediaId: init.id });
    assert.equal(made.status, 201);
    await s.pipeline.idle();
    assert.equal(
      (await s.call(ali.id, "GET", `${url}/${made.body.id}`)).body.state,
      "PUBLISHED",
    );
  }
  const init = await s.call(ali.id, "POST", "/api/uploads/init", {
    kind: "reel",
    mimeType: "video/mp4",
    byteSize: 5,
    durationMs: 5,
  });
  assert.equal(
    (await s.call(ali.id, "POST", "/api/reels", { mediaId: init.body.id }))
      .status,
    409,
  );
});

test("[001-AC1] [001-AC6] data survives a restart and unfinished processing resumes", async (t) => {
  const stuck = await startStack({
    db: s.db,
    root: s.root,
    optimize: () => new Promise(() => {}),
  });
  const up = await stuck.put(
    ali.id,
    "post-image",
    "image/jpeg",
    await makeImage(500, 300, { quality: 2 }),
  );
  const post = await stuck.call(ali.id, "POST", "/api/posts", {
    caption: "баъди restart",
    media: [{ id: up.id }],
  });
  await stuck.close({ keep: true });
  const friend = await makeAccount(s.db, "media_friend");
  await s.call(friend.id, "POST", "/api/follows", { followingId: ali.id });
  const chat = await s.services.conversations.open(ali.id, friend.id);
  await s.call(friend.id, "POST", "/api/messages", {
    conversationId: chat.id,
    clientMessageId: "r1",
    body: "мемонад",
  });
  const fresh = await openTestDb({ clean: false });
  t.after(() => fresh.$disconnect());
  const again = await startStack({ db: fresh, root: s.root });
  await again.pipeline.resume();
  await again.pipeline.idle();
  const got = await again.call(ali.id, "GET", `/api/posts/${post.body.id}`);
  assert.deepEqual(
    [got.body.caption, got.body.state],
    ["баъди restart", "PUBLISHED"],
  );
  assert.equal(
    (await again.call(ali.id, "GET", `/api/conversations/${chat.id}`)).body
      .messages[0].body,
    "мемонад",
  );
  assert.equal(
    (
      await again.call(friend.id, "POST", "/api/follows", {
        followingId: ali.id,
      })
    ).body.status,
    "ACCEPTED",
  );
  assert.equal(
    (
      await fetch(`${again.base}/api/media/${up.id}`, {
        headers: { "x-test-user": ali.id },
      })
    ).status,
    200,
  );
  await again.close({ keep: true });
});

test("[001-AC10] a missing file gives a general retry answer without its path", async () => {
  const up = await s.upload(
    ali.id,
    "post-image",
    "image/jpeg",
    await makeImage(200, 200, { quality: 2 }),
  );
  await s.pipeline.idle();
  const row = await s.db.media.findUnique({ where: { id: up.id } });
  await s.storage.remove(row.displayKey ?? row.objectKey);
  const res = await s.call(ali.id, "GET", `/api/media/${up.id}`);
  assert.deepEqual([res.status, res.body.code], [503, "STORAGE_UNAVAILABLE"]);
  const said = JSON.stringify(res.body) + s.logs.join("");
  assert.ok(!said.includes(row.objectKey) && !said.includes("instagram-it-"));
});

test("[001-AC5] a phone video recorded sideways stays upright", async () => {
  const flat = await makeVideo(dir, "flat.mp4", [
    "-f",
    "lavfi",
    "-i",
    "testsrc=size=640x360:rate=10",
    "-t",
    "1",
    "-c:v",
    "libx264",
    "-qp",
    "0",
    "-pix_fmt",
    "yuv420p",
  ]);
  const file = await makeVideo(dir, "turned.mp4", [
    "-i",
    flat,
    "-c",
    "copy",
    "-metadata:s:v:0",
    "rotate=90",
  ]);
  assert.deepEqual(
    (({ width, height }) => [width, height])(await probeMedia(file)),
    [360, 640],
  );
  const up = await s.upload(
    ali.id,
    "reel",
    "video/mp4",
    await readFile(file),
    1000,
  );
  await s.pipeline.idle();
  const row = await s.db.media.findUnique({ where: { id: up.id } });
  const out = await probeMedia(s.storage.pathOf(row.displayKey));
  assert.deepEqual([out.width, out.height], [360, 640]);
});

test("[001-AC8] a carousel leaves FAILED only when its last failed file is retried", async (t) => {
  let broken = true;
  let open;
  const gate = new Promise((r) => {
    open = r;
  });
  const f = await startStack({
    db: s.db,
    root: s.root,
    optimize: async (...a) => {
      await gate;
      if (broken) throw new Error("codec");
      return optimizeMedia(...a);
    },
  });
  t.after(() => f.close({ keep: true }));
  const ids = [];
  for (let i = 0; i < 2; i += 1)
    ids.push(
      (
        await f.put(
          ali.id,
          "post-image",
          "image/jpeg",
          await makeImage(300, 300),
        )
      ).id,
    );
  const post = await f.call(ali.id, "POST", "/api/posts", {
    media: ids.map((id) => ({ id })),
  });
  open();
  await f.pipeline.idle();
  broken = false;
  const read = async () =>
    (await f.call(ali.id, "GET", `/api/posts/${post.body.id}`)).body;
  await f.call(ali.id, "POST", `/api/uploads/${ids[0]}/retry`);
  await f.pipeline.idle();
  const half = await read();
  assert.equal(half.state, "FAILED");
  assert.deepEqual(
    half.media.filter((m) => m.state === "FAILED").map((m) => m.id),
    [ids[1]],
  );
  await f.call(ali.id, "POST", `/api/uploads/${ids[1]}/retry`);
  await f.pipeline.idle();
  assert.equal((await read()).state, "PUBLISHED");
});

test("[001-AC8] a failed story is marked FAILED", async (t) => {
  let open;
  const gate = new Promise((r) => {
    open = r;
  });
  const f = await startStack({
    db: s.db,
    root: s.root,
    optimize: async () => {
      await gate;
      throw new Error("codec");
    },
  });
  t.after(() => f.close({ keep: true }));
  const up = await f.upload(
    ali.id,
    "story",
    "image/jpeg",
    await makeImage(100, 100),
  );
  const story = await f.call(ali.id, "POST", "/api/stories", {
    mediaId: up.id,
  });
  assert.equal(story.body.state, "PROCESSING");
  open();
  await f.pipeline.idle();
  assert.equal(
    (await f.call(ali.id, "GET", `/api/stories/${story.body.id}`)).body.state,
    "FAILED",
  );
});

test("[001-AC6] a database outage during processing is retried without a restart", async (t) => {
  let down = false;
  let calls = 0;
  const db = new Proxy(s.db, {
    get(target, name) {
      if (name === "$transaction" && down) {
        down = false;
        return async () => {
          throw Object.assign(new Error("down"), { code: "P1001" });
        };
      }
      return target[name];
    },
  });
  const f = await startStack({
    db,
    root: s.root,
    retryMs: 20,
    optimize: async (...a) => {
      calls += 1;
      if (calls === 1) {
        down = true;
        throw new Error("lost");
      }
      return optimizeMedia(...a);
    },
  });
  t.after(() => f.close({ keep: true }));
  const up = await f.upload(
    ali.id,
    "post-image",
    "image/jpeg",
    await makeImage(100, 100),
  );
  const state = async () =>
    (await s.db.media.findUnique({ where: { id: up.id } })).state;
  for (let i = 0; i < 100 && (await state()) !== "PUBLISHED"; i += 1)
    await new Promise((r) => setTimeout(r, 50));
  assert.deepEqual([await state(), calls], ["PUBLISHED", 2]);
});

test("[001-AC8] retrying both failed carousel files at once publishes the post", async (t) => {
  for (let round = 0; round < 5; round += 1) {
    let broken = true;
    let open;
    const gate = new Promise((r) => {
      open = r;
    });
    const f = await startStack({
      db: s.db,
      root: s.root,
      optimize: async (...a) => {
        await gate;
        if (broken) throw new Error("codec");
        return optimizeMedia(...a);
      },
    });
    t.after(() => f.close({ keep: true }));
    const ids = [];
    for (let i = 0; i < 2; i += 1)
      ids.push(
        (
          await f.put(
            ali.id,
            "post-image",
            "image/jpeg",
            await makeImage(60, 60),
          )
        ).id,
      );
    const post = await f.call(ali.id, "POST", "/api/posts", {
      media: ids.map((id) => ({ id })),
    });
    open();
    await f.pipeline.idle();
    broken = false;
    await Promise.all(
      ids.map((id) => f.call(ali.id, "POST", `/api/uploads/${id}/retry`)),
    );
    await f.pipeline.idle();
    assert.equal(
      (await f.call(ali.id, "GET", `/api/posts/${post.body.id}`)).body.state,
      "PUBLISHED",
      `round ${round}`,
    );
  }
});

test("[001-AC6] work queued before a start without a database is picked up later", async (t) => {
  const media = await s.db.media.create({
    data: {
      ownerId: ali.id,
      kind: "post-image",
      mimeType: "image/jpeg",
      byteSize: 1,
      state: "PROCESSING",
      queuedAt: new Date(),
    },
  });
  const { objectKey } = await s.storage.put({
    bytes: await makeImage(60, 60),
    extension: "jpg",
  });
  await s.db.media.update({ where: { id: media.id }, data: { objectKey } });
  let down = true;
  const db = new Proxy(s.db, {
    get: (target, name) =>
      name === "media" && down
        ? {
            findMany: async () => {
              down = false;
              throw Object.assign(new Error("down"), { code: "P1001" });
            },
          }
        : target[name],
  });
  const f = await startStack({ db, root: s.root, sweepMs: 20 });
  t.after(() => f.close({ keep: true }));
  f.pipeline.start();
  const state = async () =>
    (await s.db.media.findUnique({ where: { id: media.id } })).state;
  for (let i = 0; i < 100 && (await state()) !== "PUBLISHED"; i += 1)
    await new Promise((r) => setTimeout(r, 50));
  assert.equal(await state(), "PUBLISHED");
});

test("[001-AC6] repeating complete after a lost answer queues the file again", async (t) => {
  const f = await startStack({ db: s.db, root: s.root });
  t.after(() => f.close({ keep: true }));
  const bytes = await makeImage(60, 60);
  const init = await f.call(ali.id, "POST", "/api/uploads/init", {
    kind: "post-image",
    mimeType: "image/jpeg",
    byteSize: bytes.length,
  });
  await fetch(`${f.base}/api/uploads/${init.body.id}/content`, {
    method: "PUT",
    headers: { "x-test-user": ali.id },
    body: bytes,
  });
  await s.db.media.update({
    where: { id: init.body.id },
    data: { queuedAt: new Date() },
  });
  assert.equal(
    (await f.call(ali.id, "POST", `/api/uploads/${init.body.id}/complete`))
      .status,
    202,
  );
  await f.pipeline.idle();
  assert.equal(
    (await f.call(ali.id, "GET", `/api/uploads/${init.body.id}`)).body.state,
    "PUBLISHED",
  );
});

test("[001-AC5] photo is upright for every phone direction and never wider than 2160", async () => {
  const jpeg = await makeImage(2400, 1200);
  const input = path.join(dir, "turn.jpg");
  const output = path.join(dir, "turn.webp");
  for (let orientation = 1; orientation <= 8; orientation += 1) {
    await writeFile(input, withOrientation(jpeg, orientation));
    const { width, height } = await optimizeMedia({
      input,
      output,
      mimeType: "image/jpeg",
    });
    assert.deepEqual(
      [width, height],
      orientation < 5 ? [2160, 1080] : [1080, 2160],
      String(orientation),
    );
  }
});
