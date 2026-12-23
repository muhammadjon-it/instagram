import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { canReadPrivateMedia } from '../src/auth/permissions.js';
import { createPrivateStorage } from '../src/media/storage.js';
import { mkdtemp } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

test('[001-AC1] [001-AC2] [001-AC3] [001-AC4] [001-AC6] end-to-end domain slice', async () => {
  const db = { account: { create: async ({ data }) => ({ id: 'a1', ...data }) }, profile: { update: async ({ data }) => data }, follow: { upsert: async ({ create }) => create }, media: { create: async ({ data }) => data } };
  const app = createApp({ db });
  assert.equal((await app.inject({ method: 'POST', path: '/api/accounts', body: { username: 'm', email: 'm@x', passwordHash: 'h' } })).statusCode, 201);
  assert.equal(canReadPrivateMedia({ ownerId: 'a1', viewerId: 'a1', visibility: 'PRIVATE', acceptedFollower: false }), true);
  const root = await mkdtemp(path.join(os.tmpdir(), 'instagram-ac-'));
  const stored = await createPrivateStorage({ root }).put({ bytes: Buffer.from('x'), extension: 'jpg' });
  assert.match(stored.objectKey, /\.jpg$/);
});
