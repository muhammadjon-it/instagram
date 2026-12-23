import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

function fakeDb() {
  return {
    account: { create: async ({ data }) => ({ id: 'a1', ...data }), findUnique: async () => null },
    follow: { upsert: async ({ create }) => ({ id: 'f1', ...create }) },
    message: { upsert: async ({ create }) => ({ id: 'm1', ...create }) },
  };
}

test('[001-AC11] API returns stable error contract for unknown route', async () => {
  const result = await createApp({ db: fakeDb() }).inject({ method: 'GET', path: '/missing' });
  assert.equal(result.statusCode, 404);
  assert.equal(result.body.code, 'NOT_FOUND');
  assert.equal(result.body.messageKey, 'errors.notFound');
  assert.ok(result.body.requestId);
});

test('[001-AC1] API creates account through service boundary', async () => {
  const result = await createApp({ db: fakeDb() }).inject({ method: 'POST', path: '/api/accounts', body: { username: 'm', email: 'm@x', passwordHash: 'hash' } });
  assert.equal(result.statusCode, 201);
  assert.equal(result.body.username, 'm');
});

test('[001-AC9] API sends a retry-safe Direct message', async () => {
  const result = await createApp({ db: fakeDb() }).inject({ method: 'POST', path: '/api/messages', headers: { 'idempotency-key': 'client-1' }, body: { conversationId: 'c', senderId: 'a', body: 'hi' } });
  assert.equal(result.statusCode, 201);
  assert.equal(result.body.clientMessageId, 'client-1');
});
