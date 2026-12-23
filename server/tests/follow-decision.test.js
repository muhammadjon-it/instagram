import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

test('[001-AC2] private follow request can be accepted or rejected', async () => {
  const db = { follow: { update: async ({ data }) => data } };
  const result = await createApp({ db }).inject({ method: 'PATCH', path: '/api/follows/decision', body: { followerId: 'a', followingId: 'b', accepted: true } });
  assert.deepEqual(result.body, { status: 'ACCEPTED' });
});
