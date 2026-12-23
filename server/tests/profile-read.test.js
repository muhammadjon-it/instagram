import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

test('[001-AC1] profile API reads profile by account id', async () => {
  const db = { profile: { findUnique: async ({ where }) => ({ accountId: where.accountId, language: 'tg' }) } };
  const result = await createApp({ db }).inject({ method: 'GET', path: '/api/profiles/a1' });
  assert.deepEqual(result.body, { accountId: 'a1', language: 'tg' });
});
