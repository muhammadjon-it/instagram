import test from 'node:test';
import assert from 'node:assert/strict';
import { createOptimizationQueue } from '../src/media/queue.js';

test('[001-AC5] media optimization queue accepts a media job', () => {
  const queue = createOptimizationQueue();
  assert.deepEqual(queue.enqueue('media-1'), { mediaId: 'media-1', status: 'QUEUED' });
  assert.equal(queue.list().length, 1);
});

test('[001-AC6] optimization worker records failure and supports retry', async () => {
  const queue = createOptimizationQueue();
  queue.enqueue('media-2');
  const failed = await queue.process(async () => { throw new Error('codec'); });
  assert.equal(failed.status, 'FAILED');
  assert.equal(queue.retry('media-2'), true);
  const done = await queue.process(async () => ({ thumbnail: 'ok' }));
  assert.equal(done.status, 'DONE');
});
