import test from 'node:test';
import assert from 'node:assert/strict';
import { createOptimizationQueue } from '../src/media/queue.js';

test('[001-AC5] media optimization queue accepts a media job', () => {
  const queue = createOptimizationQueue();
  assert.deepEqual(queue.enqueue('media-1'), { mediaId: 'media-1', status: 'QUEUED' });
  assert.equal(queue.list().length, 1);
});
