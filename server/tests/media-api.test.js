import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

test('[001-AC4] media API validates and persists upload metadata', async () => {
  const db = { media: { create: async ({ data }) => ({ id: 'm1', ...data }) } };
  const result = await createApp({ db }).inject({ method: 'POST', path: '/api/media', body: { ownerId: 'a1', objectKey: 'a.jpg', media: { kind: 'post-image', mimeType: 'image/jpeg', byteSize: 10 } } });
  assert.equal(result.statusCode, 201);
  assert.equal(result.body.state, 'PROCESSING');
});
