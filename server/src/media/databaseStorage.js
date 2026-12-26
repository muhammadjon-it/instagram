import { createReadStream } from "node:fs";
import { access, open, rename, rm } from "node:fs/promises";

const PART = 1024 * 1024;

// Дар ҳостинг диск муваққатӣ аст: ҳар файл дар база нусха дорад ва ҳангоми лозим шудан ба диск бармегардад.
// files: анбори диск аз storage.js.
export function createDatabaseStorage(files, db) {
  const waiting = new Map();
  async function restore(key) {
    const file = await files.temp();
    try {
      const target = await open(file, "wx");
      let part = 0;
      try {
        for (; ; part += 1) {
          const row = await db.storedFile.findUnique({
            where: { key_part: { key, part } },
          });
          if (!row) break;
          await target.write(row.bytes);
        }
      } finally {
        await target.close();
      }
      // Дар база ҳам нест: хонданаш мисли пештара ENOENT медиҳад.
      if (part) await rename(file, files.pathOf(key));
    } finally {
      await rm(file, { force: true });
    }
  }
  async function local(key) {
    const path = files.pathOf(key);
    const exists = await access(path).then(
      () => true,
      () => false,
    );
    if (exists) return path;
    if (!waiting.has(key))
      waiting.set(
        key,
        restore(key).finally(() => waiting.delete(key)),
      );
    await waiting.get(key);
    return path;
  }
  const remove = async (key) => {
    await files.remove(key);
    await db.storedFile.deleteMany({ where: { key } });
  };
  async function save(key) {
    try {
      let part = 0;
      const source = createReadStream(files.pathOf(key), {
        highWaterMark: PART,
      });
      for await (const bytes of source) {
        await db.storedFile.create({ data: { key, part, bytes } });
        part += 1;
      }
      return key;
    } catch (error) {
      await remove(key).catch(() => {});
      throw error;
    }
  }
  return {
    ...files,
    local,
    remove,
    async put(input) {
      const { objectKey } = await files.put(input);
      return { objectKey: await save(objectKey) };
    },
    commit: async (file) => save(await files.commit(file)),
    async size(key) {
      await local(key);
      return files.size(key);
    },
    async read(key, range) {
      await local(key);
      return files.read(key, range);
    },
    async get(key) {
      await local(key);
      return files.get(key);
    },
  };
}
