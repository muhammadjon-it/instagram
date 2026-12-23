import test from 'node:test';
import assert from 'node:assert/strict';
import { createLikeService } from '../src/services/like.js';

test('[001-AC7] like service is idempotent and transaction-bound', async () => {
  const calls = [];
  const db = { $transaction: async (work) => work({ like: { upsert: async (x) => (calls.push(x), { id: 'l1' }), delete: async () => ({ id: 'l1' }) } }) };
  const service = createLikeService(db);
  assert.equal((await service.like('p', 'a')).id, 'l1');
  assert.equal((await service.like('p', 'a')).id, 'l1');
  assert.equal(calls.length, 2);
  await service.unlike('p', 'a');
});
