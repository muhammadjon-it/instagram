import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { startStack, makeAccount, makeVideo } from '../helpers/env.js';
import { probeMedia } from '../../src/media/probe.js';
import { optimizeMedia } from '../../src/media/optimize.js';

let s; let ali; let dir;
before(async () => {
  s = await startStack();
  ali = await makeAccount(s.db, 'media_ali');
  dir = await mkdtemp(path.join(os.tmpdir(), 'instagram-fixtures-'));
});
after(async () => { await s?.close(); if (dir) await rm(dir, { recursive: true, force: true }); });

const noise = (w, h) => sharp({ create: { width: w, height: h, channels: 3, noise: { type: 'gaussian', mean: 128, sigma: 40 } } });

test('[001-AC5] photo gets a smaller upright copy', async () => {
  const bytes = await noise(1600, 1000).withMetadata({ orientation: 6 }).jpeg({ quality: 100 }).toBuffer();
  const up = await s.upload(ali.id, 'post-image', 'image/jpeg', bytes);
  assert.equal(up.status, 202);
  await s.pipeline.idle();
  const row = await s.db.media.findUnique({ where: { id: up.id } });
  assert.equal(row.state, 'PUBLISHED');
  assert.ok(row.displayByteSize < row.byteSize);
  assert.deepEqual([row.width, row.height], [1000, 1600]);
  const res = await fetch(`${s.base}/api/media/${up.id}`, { headers: { 'x-test-user': ali.id } });
  assert.equal(res.headers.get('content-type'), 'image/webp');
  const meta = await sharp(Buffer.from(await res.arrayBuffer())).metadata();
  assert.ok(meta.height > meta.width && !meta.orientation);
});

test('[001-AC5] original is served when the copy is not smaller', async () => {
  const bytes = await sharp({ create: { width: 8, height: 8, channels: 3, background: '#fff' } }).webp({ quality: 1 }).toBuffer();
  const up = await s.upload(ali.id, 'post-image', 'image/webp', bytes);
  await s.pipeline.idle();
  const row = await s.db.media.findUnique({ where: { id: up.id } });
  assert.deepEqual([row.state, row.displayKey], ['PUBLISHED', null]);
  const res = await fetch(`${s.base}/api/media/${up.id}`, { headers: { 'x-test-user': ali.id } });
  assert.deepEqual(Buffer.from(await res.arrayBuffer()), bytes);
});

test('[001-AC4] [001-AC5] MOV video keeps its length, sound and direction', async () => {
  const file = await makeVideo(dir, 'v.mov', ['-f', 'lavfi', '-i', 'testsrc=size=360x640:rate=25', '-f', 'lavfi', '-i', 'sine=frequency=440', '-t', '2', '-c:v', 'libx264', '-qp', '0', '-pix_fmt', 'yuv420p', '-c:a', 'aac']);
  const up = await s.upload(ali.id, 'reel', 'video/quicktime', await readFile(file), 2000);
  assert.equal(up.status, 202, JSON.stringify(up));
  await s.pipeline.idle();
  const row = await s.db.media.findUnique({ where: { id: up.id } });
  assert.equal(row.state, 'PUBLISHED');
  assert.equal(row.displayMimeType, 'video/mp4');
  const out = await probeMedia(s.storage.pathOf(row.displayKey));
  assert.ok(Math.abs(out.durationMs - 2000) < 300);
  assert.equal(out.hasAudio, true);
  assert.deepEqual([out.width, out.height], [360, 640]);
});

test('[001-AC5] audio is compressed and keeps its length', async () => {
  const file = await makeVideo(dir, 'a.wav', ['-f', 'lavfi', '-i', 'sine=frequency=440', '-t', '3']);
  const up = await s.upload(ali.id, 'audio', 'audio/wav', await readFile(file), 3000);
  assert.equal(up.status, 202, JSON.stringify(up));
  await s.pipeline.idle();
  const row = await s.db.media.findUnique({ where: { id: up.id } });
  assert.equal(row.displayMimeType, 'audio/mp4');
  assert.ok(Math.abs(row.durationMs - 3000) < 300);
});

test('[001-AC4] the real content is checked, not the declared one', async () => {
  const before = (await readdir(s.root)).length;
  const fake = await s.upload(ali.id, 'post-image', 'image/jpeg', Buffer.from('#EXTM3U\nfile:///etc/passwd\n'));
  assert.deepEqual([fake.status, fake.body.code], [400, 'MEDIA_INVALID']);
  const long = await makeVideo(dir, 'long.mp4', ['-f', 'lavfi', '-i', 'color=size=64x64:rate=5', '-t', '62', '-c:v', 'libx264', '-pix_fmt', 'yuv420p']);
  const story = await s.upload(ali.id, 'story', 'video/mp4', await readFile(long), 1000);
  assert.deepEqual([story.status, story.body.code], [400, 'MEDIA_DURATION_LIMIT']);
  assert.equal((await readdir(s.root)).length, before, 'файли радшуда намемонад');
});

test('[001-AC4] a body longer than declared is refused', async () => {
  const init = await s.call(ali.id, 'POST', '/api/uploads/init', { kind: 'avatar', mimeType: 'image/png', byteSize: 10 });
  const put = await fetch(`${s.base}/api/uploads/${init.body.id}/content`, { method: 'PUT', headers: { 'x-test-user': ali.id }, body: Buffer.alloc(5000) });
  assert.deepEqual([put.status, (await put.json()).code], [400, 'MEDIA_SIZE_MISMATCH']);
});

test('[001-AC6] [001-AC8] failed processing publishes nothing and Retry finishes the post', async (t) => {
  let broken = true;
  let postCreated;
  const gate = new Promise((resolve) => { postCreated = resolve; });
  const f = await startStack({ db: s.db, root: s.root, optimize: async (...a) => { await gate; if (broken) throw new Error('codec /secret/path'); return optimizeMedia(...a); } });
  t.after(() => f.close({ keep: true }));
  const up = await f.upload(ali.id, 'post-image', 'image/jpeg', await noise(400, 400).jpeg().toBuffer());
  const post = await f.call(ali.id, 'POST', '/api/posts', { caption: 'retry', mediaIds: [up.id] });
  assert.deepEqual([post.status, post.body.state], [201, 'PROCESSING']);
  postCreated();
  await f.pipeline.idle();
  assert.equal((await f.call(ali.id, 'GET', `/api/posts/${post.body.id}`)).body.state, 'FAILED');
  const viewer = await makeAccount(s.db, 'media_viewer');
  assert.equal((await f.call(viewer.id, 'GET', `/api/posts/${post.body.id}`)).status, 404);
  const status = await f.call(ali.id, 'GET', `/api/uploads/${up.id}`);
  assert.deepEqual([status.body.state, status.body.failureCode, status.body.canRetry], ['FAILED', 'MEDIA_PROCESSING_FAILED', true]);
  assert.ok(!f.logs.join('').includes('/secret/path'));
  broken = false;
  assert.equal((await f.call(viewer.id, 'POST', `/api/uploads/${up.id}/retry`)).status, 403);
  assert.equal((await f.call(ali.id, 'POST', `/api/uploads/${up.id}/retry`)).status, 202);
  await f.pipeline.idle();
  assert.equal((await f.call(viewer.id, 'GET', `/api/posts/${post.body.id}`)).body.state, 'PUBLISHED');
});

test('[001-AC8] story and reel move from processing to published', async () => {
  for (const [kind, url] of [['story', '/api/stories'], ['reel', '/api/reels']]) {
    const file = await makeVideo(dir, `${kind}.mp4`, ['-f', 'lavfi', '-i', 'testsrc=size=64x64:rate=5', '-t', '1', '-c:v', 'libx264', '-pix_fmt', 'yuv420p']);
    const init = await s.upload(ali.id, kind, 'video/mp4', await readFile(file), 1000);
    const made = await s.call(ali.id, 'POST', url, { mediaId: init.id });
    assert.equal(made.status, 201);
    await s.pipeline.idle();
    assert.equal((await s.call(ali.id, 'GET', `${url}/${made.body.id}`)).body.state, 'PUBLISHED');
  }
  const init = await s.call(ali.id, 'POST', '/api/uploads/init', { kind: 'reel', mimeType: 'video/mp4', byteSize: 5, durationMs: 5 });
  assert.equal((await s.call(ali.id, 'POST', '/api/reels', { mediaId: init.body.id })).status, 409);
});

test('[001-AC1] [001-AC6] data survives a restart and unfinished processing resumes', async () => {
  const stuck = await startStack({ db: s.db, root: s.root, optimize: () => new Promise(() => {}) });
  const up = await stuck.upload(ali.id, 'post-image', 'image/jpeg', await noise(500, 300).jpeg({ quality: 100 }).toBuffer());
  const post = await stuck.call(ali.id, 'POST', '/api/posts', { caption: 'баъди restart', mediaIds: [up.id] });
  await stuck.close({ keep: true });
  const again = await startStack({ db: s.db, root: s.root });
  await again.pipeline.resume();
  await again.pipeline.idle();
  const got = await again.call(ali.id, 'GET', `/api/posts/${post.body.id}`);
  assert.deepEqual([got.body.caption, got.body.state], ['баъди restart', 'PUBLISHED']);
  assert.equal((await fetch(`${again.base}/api/media/${up.id}`, { headers: { 'x-test-user': ali.id } })).status, 200);
  await again.close({ keep: true });
});

test('[001-AC10] a missing file gives a general retry answer without its path', async () => {
  const up = await s.upload(ali.id, 'post-image', 'image/jpeg', await noise(200, 200).jpeg({ quality: 100 }).toBuffer());
  await s.pipeline.idle();
  const row = await s.db.media.findUnique({ where: { id: up.id } });
  await s.storage.remove(row.displayKey ?? row.objectKey);
  const res = await s.call(ali.id, 'GET', `/api/media/${up.id}`);
  assert.deepEqual([res.status, res.body.code], [503, 'STORAGE_UNAVAILABLE']);
  const said = JSON.stringify(res.body) + s.logs.join('');
  assert.ok(!said.includes(row.objectKey) && !said.includes('instagram-it-'));
});
