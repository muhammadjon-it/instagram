import test from 'node:test';
import assert from 'node:assert/strict';
import { createPublicationService } from '../src/services/publication.js';

test('[001-AC8] publication service enforces state transitions', async () => {
  const db = { post: { update: async ({ data }) => data } };
  const service = createPublicationService(db, 'post');
  assert.deepEqual(await service.transition('p1', 'PROCESSING', 'PUBLISHED'), { state: 'PUBLISHED' });
  await assert.rejects(() => service.transition('p1', 'PUBLISHED', 'PROCESSING'), /INVALID_PUBLICATION_TRANSITION/);
});
