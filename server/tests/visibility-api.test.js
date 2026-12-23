import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

test('[001-AC2] account visibility API switches public/private', async () => {
  const db = { account: { update: async ({ data }) => data } };
  const app = createApp({ db });
  const result = await app.inject({ method: 'PATCH', path: '/api/accounts/a1/visibility', body: { visibility: 'PRIVATE' } });
  assert.deepEqual(result.body, { visibility: 'PRIVATE' });
});
