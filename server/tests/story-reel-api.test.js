import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

test('[001-AC8] story and reel APIs validate media before persistence', async () => {
  const calls = [];
  const db = { story: { create: async ({ data }) => (calls.push(data), { id: 's1', ...data }) }, reel: { create: async ({ data }) => (calls.push(data), { id: 'r1', ...data }) } };
  const app = createApp({ db });
  const media = { kind: 'story', mimeType: 'video/mp4', byteSize: 1000, durationMs: 1000 };
  assert.equal((await app.inject({ method: 'POST', path: '/api/stories', body: { authorId: 'a', mediaId: 'm', media } })).statusCode, 201);
  assert.equal((await app.inject({ method: 'POST', path: '/api/reels', body: { authorId: 'a', mediaId: 'm', media: { ...media, kind: 'reel' } } })).statusCode, 201);
  assert.equal(calls.length, 2);
});
