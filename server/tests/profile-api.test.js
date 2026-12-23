import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

test('[001-AC1] profile API updates supported language and bio', async () => {
  const db = { profile: { update: async ({ data }) => data } };
  const result = await createApp({ db }).inject({ method: 'PATCH', path: '/api/profiles/a1', body: { bio: 'hello', language: 'ru' } });
  assert.deepEqual(result.body, { bio: 'hello', language: 'ru' });
});
