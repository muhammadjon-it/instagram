import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createPrivateStorage } from '../src/media/storage.js';

test('[001-AC6] private storage writes, reads and removes objects', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'instagram-media-'));
  const storage = createPrivateStorage({ root });
  const saved = await storage.put({ bytes: Buffer.from('secret'), extension: 'jpg' });
  assert.match(saved.objectKey, /\.jpg$/);
  assert.equal((await storage.get(saved.objectKey)).toString(), 'secret');
  await storage.remove(saved.objectKey);
  await assert.rejects(() => storage.get(saved.objectKey));
});
