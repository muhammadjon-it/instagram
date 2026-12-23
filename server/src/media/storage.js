import { mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

export function createPrivateStorage({ root }) {
  return {
    async put({ bytes, extension = 'bin' }) {
      const objectKey = `${crypto.randomUUID()}.${extension.replace(/[^a-z0-9]/gi, '')}`;
      const absolute = path.join(root, objectKey);
      await mkdir(root, { recursive: true });
      await writeFile(absolute, bytes, { flag: 'wx' });
      return { objectKey };
    },
    async get(objectKey) { return readFile(path.join(root, objectKey)); },
    async remove(objectKey) { await rm(path.join(root, objectKey), { force: true }); },
  };
}
