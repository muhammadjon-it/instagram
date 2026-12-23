import test from 'node:test';
import assert from 'node:assert/strict';
import { IdempotencyStore } from '../src/http/idempotency.js';

test('[001-AC7] idempotency store returns one result for a repeated key', async () => {
  const store = new IdempotencyStore();
  let calls = 0;
  const first = await store.run('user-1', 'key-1', async () => ({ value: ++calls }));
  const second = await store.run('user-1', 'key-1', async () => ({ value: ++calls }));
  assert.deepEqual(first, { value: 1 });
  assert.deepEqual(second, { value: 1 });
  assert.equal(calls, 1);
});
