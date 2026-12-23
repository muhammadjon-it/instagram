import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

test('[001-AC10] health route returns a safe response', async () => {
  const app = createApp();
  const response = await app.inject({ method: 'GET', path: '/health' });
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body, { ok: true });
});
