import test from 'node:test';
import assert from 'node:assert/strict';
import { createStoryService } from '../src/services/story.js';
import { createReelService } from '../src/services/reel.js';
import { createConversationService } from '../src/services/conversation.js';
import { createMediaService } from '../src/services/media.js';

test('[001-AC8] story, reel and conversation services persist through db boundary', async () => {
  const db = {
    story: { create: async ({ data }) => data, updateMany: async () => ({ count: 1 }) },
    reel: { create: async ({ data }) => data },
    conversation: { create: async () => ({ id: 'c1' }) },
    message: { findMany: async () => [{ id: 'm1' }] },
    media: { create: async ({ data }) => data, update: async ({ data }) => data },
  };
  assert.equal((await createStoryService(db).create('a', 'm', new Date())).state, 'PROCESSING');
  assert.equal((await createReelService(db).create('a', 'm')).state, 'PROCESSING');
  assert.equal((await createConversationService(db).create()).id, 'c1');
  assert.equal((await createConversationService(db).messages('c1')).length, 1);
  assert.equal((await createMediaService(db).create('a', { objectKey: 'x', mimeType: 'image/jpeg', byteSize: 10 })).state, 'PROCESSING');
});
