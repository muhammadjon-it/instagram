import { createWriteStream } from "node:fs";
import {
  mkdir,
  open,
  writeFile,
  readFile,
  rm,
  rename,
  stat,
} from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { pipeline } from "node:stream/promises";
import { appError } from "../utils/errors.js";

const KEY = /^[a-z0-9-]+(\.[a-z0-9]+)?$/i;

export function createPrivateStorage({ root }) {
  const pathOf = (objectKey) => {
    if (typeof objectKey !== "string" || !KEY.test(objectKey))
      throw appError(404, "NOT_FOUND");
    return path.resolve(root, objectKey);
  };
  return {
    pathOf,
    // Роҳи файли тайёр барои ffmpeg. Дар анбори база (databaseStorage.js) аввал файл ба диск меояд.
    local: async (objectKey) => pathOf(objectKey),
    async put({ bytes, extension = "bin" }) {
      const objectKey = `${crypto.randomUUID()}.${extension.replace(/[^a-z0-9]/gi, "")}`;
      await mkdir(root, { recursive: true });
      await writeFile(pathOf(objectKey), bytes, { flag: "wx" });
      return { objectKey };
    },
    // Роҳи муваққатӣ: файл танҳо баъди commit ба анбор медарояд.
    async temp() {
      await mkdir(root, { recursive: true });
      return path.resolve(root, `${crypto.randomUUID()}.part`);
    },
    async receive(stream, maxBytes) {
      const file = await this.temp();
      let size = 0;
      try {
        await pipeline(
          stream,
          async function* limit(source) {
            for await (const chunk of source) {
              size += chunk.length;
              if (size > maxBytes) throw appError(400, "MEDIA_SIZE_MISMATCH");
              yield chunk;
            }
          },
          createWriteStream(file, { flags: "wx" }),
        );
        return { file, size };
      } catch (error) {
        await rm(file, { force: true });
        throw error;
      }
    },
    async commit(file) {
      const objectKey = crypto.randomUUID();
      await rename(file, pathOf(objectKey));
      return objectKey;
    },
    async discard(file) {
      await rm(file, { force: true });
    },
    async size(objectKey) {
      return (await stat(pathOf(objectKey))).size;
    },
    // range: { start, end }, ҳарду дохил. Бе он файл пурра хонда мешавад.
    async read(objectKey, range) {
      const handle = await open(pathOf(objectKey), "r");
      const { size } = await handle.stat();
      return { stream: handle.createReadStream(range), size };
    },
    async get(objectKey) {
      return readFile(pathOf(objectKey));
    },
    async remove(objectKey) {
      await rm(pathOf(objectKey), { force: true });
    },
  };
}
