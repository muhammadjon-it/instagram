import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

test('[001-AC8] post API creates and publishes through service boundary', async () => {
  const db = {
    $transaction: async (work) => work(db),
    post: {
      create: async ({ data }) => ({ id: 'p1', ...data }),
      update: async ({ data }) => ({ id: 'p1', ...data }),
    },
  };
  const app = createApp({ db });
  const created = await app.inject({ method: 'POST', path: '/api/posts', body: { authorId: 'a1', caption: 'hello', mediaIds: [] } });
  assert.equal(created.statusCode, 201);
  const published = await app.inject({ method: 'POST', path: '/api/posts/p1/publish' });
  assert.equal(published.body.state, 'PUBLISHED');
});
