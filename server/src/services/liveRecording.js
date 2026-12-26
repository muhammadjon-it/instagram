import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import {
  appendFile,
  readdir,
  rename,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import ffmpeg from "@ffmpeg-installer/ffmpeg";
import { probeMedia, SAFE_ENV } from "../media/probe.js";
import { appError, forbidden, invalid } from "../utils/errors.js";
import { createReel } from "./reel.js";

const run = promisify(execFile);
const MAX_PART = 20 * 1024 ** 2;
const MAX_REEL = 3 * 60_000;
const MIN_REEL = 1000;
const WAIT = 60_000; // баъди анҷом чанд вақт қисми охиринро интизор мешавем
const PAGE = 20;

// cwd: concat дар Windows роҳи бо «\\» навишташударо намефаҳмад, пас номҳо нисбӣ мемонанд.
const encode = (args, timeout, cwd) =>
  run(ffmpeg.path, ["-y", "-nostdin", "-v", "error", ...args], {
    env: SAFE_ENV,
    cwd,
    timeout,
    maxBuffer: 16_000_000,
    windowsHide: true,
  });

const toRecording = ({ live, ...row }) => ({
  id: row.liveId,
  title: live.title,
  startedAt: live.startedAt,
  state: row.state,
  durationMs: row.durationMs,
  size: row.size === null ? null : Number(row.size),
  incomplete: row.incomplete,
  expiresAt: row.expiresAt,
});

// Сабти эфир (R-140, D9). Браузери пахшкунанда видеоро бо қисмҳои 5-сониягӣ мефиристад.
// Файлҳо: live-<эфир>-<рақам>.webm. Рақами нав баъди аз нав кушодани саҳифа сар мешавад.
export function createLiveRecordings({ db, storage, now, logger }) {
  const turns = new Map(); // эфир → навбати навиштан
  const root = path.dirname(storage.pathOf("live"));
  const segments = async (id) =>
    (await readdir(root).catch(() => []))
      .filter((name) => name.startsWith(`live-${id}-`))
      .sort();
  const log = (error) =>
    logger.error("live.recording_failed", {
      errorName: error.name,
      errorCode: error.code,
    });

  // Қисмҳои як эфир пайи ҳам навишта мешаванд.
  function inTurn(id, work) {
    const next = (turns.get(id) ?? Promise.resolve())
      .catch(() => {})
      .then(work);
    turns.set(id, next);
    const clean = () => turns.get(id) === next && turns.delete(id);
    next.then(clean, clean);
    return next;
  }
  async function readAll(stream) {
    const chunks = [];
    let size = 0;
    for await (const chunk of stream) {
      size += chunk.length;
      if (size > MAX_PART) throw appError(400, "MEDIA_SIZE_MISMATCH");
      chunks.push(chunk);
    }
    return Buffer.concat(chunks);
  }

  async function own(id, accountId, where) {
    const row = await db.liveRecording.findFirst({
      where: { liveId: id, live: { ownerId: accountId }, ...where },
      include: { live: true },
    });
    if (!row) throw forbidden();
    return row;
  }

  // Қисмҳо бе рамзгузории нав якҷоя мешаванд: сифат кам намешавад ва кор зуд аст.
  async function build(id) {
    const { count } = await db.liveRecording.updateMany({
      where: { liveId: id, state: { in: ["RECORDING", "PROCESSING"] } },
      data: { state: "PROCESSING" },
    });
    if (!count) return;
    const names = await segments(id);
    if (!names.length)
      return db.liveRecording.deleteMany({ where: { liveId: id } });
    const extension = path.extname(names[0]);
    const listName = `live-list-${randomUUID()}.txt`;
    const list = path.join(root, listName);
    const key = `${randomUUID()}${extension}`;
    const output = path.join(root, `part-${key}`);
    try {
      await writeFile(list, names.map((name) => `file '${name}'`).join("\n"));
      await encode(
        [
          "-fflags",
          "+genpts",
          "-f",
          "concat",
          "-safe",
          "0",
          "-i",
          listName,
          "-map",
          "0",
          "-c",
          "copy",
          path.basename(output),
        ],
        10 * 60_000,
        root,
      );
      const info = await probeMedia(output);
      if (!info?.width) throw new Error("RECORDING_BROKEN");
      await rename(output, storage.pathOf(key));
      await db.liveRecording.updateMany({
        where: { liveId: id },
        data: {
          state: "READY",
          fileKey: key,
          durationMs: info.durationMs,
          size: (await stat(storage.pathOf(key))).size,
          ...(names.length > 1 && { incomplete: true }),
        },
      });
      for (const name of names)
        await rm(path.join(root, name), { force: true });
    } catch (error) {
      log(error);
      await rm(output, { force: true });
      await db.liveRecording.updateMany({
        where: { liveId: id },
        data: { state: "FAILED" },
      });
    } finally {
      await rm(list, { force: true });
    }
  }
  const drop = async (row) => {
    if (row.fileKey) await storage.remove(row.fileKey);
    for (const name of await segments(row.liveId))
      await rm(path.join(root, name), { force: true });
    await db.liveRecording.deleteMany({ where: { liveId: row.liveId } });
  };

  return {
    // part: рақами пайдарпай аз 0. fresh: сабти нав дар браузер сар шуд. last: қисми охирин.
    async receive(id, accountId, { part, fresh, last, type, stream }) {
      const number = /^\d{1,6}$/.test(part) ? Number(part) : null;
      if (number === null) throw invalid("part");
      const bytes = await readAll(stream);
      return inTurn(id, async () => {
        const row = await own(id, accountId, { state: "RECORDING" });
        // Такрори қисми аллакай гирифташуда.
        if (number < row.parts) return { parts: row.parts };
        if (number > row.parts) throw appError(409, "CONFLICT");
        const names = await segments(id);
        const isNew = fresh || !names.length;
        const extension = type?.includes("mp4") ? "mp4" : "webm";
        const name = isNew
          ? `live-${id}-${String(names.length).padStart(3, "0")}.${extension}`
          : names.at(-1);
        if (bytes.length) await appendFile(path.join(root, name), bytes);
        await db.liveRecording.update({
          where: { liveId: id },
          data: { parts: number + 1 },
        });
        if (last && row.live.status === "ENDED") build(id).catch(log);
        return { parts: number + 1 };
      });
    },

    async list(accountId, cursor) {
      if (cursor && !/^\d{1,5}$/.test(cursor)) throw invalid("cursor");
      const skip = Number(cursor || 0);
      const rows = await db.liveRecording.findMany({
        where: {
          live: { ownerId: accountId, status: "ENDED" },
          expiresAt: { gt: now() },
        },
        include: { live: true },
        orderBy: [{ expiresAt: "desc" }, { liveId: "desc" }],
        skip,
        take: PAGE + 1,
      });
      return {
        recordings: rows.slice(0, PAGE).map(toRecording),
        nextCursor: rows.length > PAGE ? String(skip + PAGE) : null,
      };
    },
    async file(id, accountId) {
      const row = await own(id, accountId, {
        state: "READY",
        expiresAt: { gt: now() },
      });
      const extension = path.extname(row.fileKey).slice(1);
      return {
        objectKey: row.fileKey,
        mimeType: `video/${extension}`,
        name: `live-${row.live.startedAt.toISOString().slice(0, 10)}.${extension}`,
      };
    },
    async remove(id, accountId) {
      await drop(
        await own(id, accountId, {
          live: { ownerId: accountId, status: "ENDED" },
        }),
      );
    },

    // Қисми интихобшуда файли нави Reel мешавад ва ҳамчун Draft кушода мешавад (015-AC27).
    async toReel(id, accountId, { startMs, endMs }) {
      const row = await own(id, accountId, {
        state: "READY",
        expiresAt: { gt: now() },
      });
      if (
        !Number.isInteger(startMs) ||
        !Number.isInteger(endMs) ||
        startMs < 0 ||
        endMs > row.durationMs + 1000 ||
        endMs - startMs < MIN_REEL ||
        endMs - startMs > MAX_REEL
      )
        throw invalid("trim");
      const key = `${randomUUID()}.mp4`;
      const output = storage.pathOf(key);
      try {
        await encode(
          [
            "-ss",
            String(startMs / 1000),
            "-i",
            storage.pathOf(row.fileKey),
            "-t",
            String((endMs - startMs) / 1000),
            "-c:v",
            "libx264",
            "-preset",
            "ultrafast",
            "-crf",
            "21",
            "-pix_fmt",
            "yuv420p",
            "-r",
            "30",
            "-c:a",
            "aac",
            "-b:a",
            "128k",
            "-movflags",
            "+faststart",
            "-threads",
            "2",
            output,
          ],
          10 * 60_000,
        );
        const info = await probeMedia(output);
        if (!info?.width) throw appError(409, "CONFLICT");
        const media = await db.media.create({
          data: {
            ownerId: accountId,
            kind: "reel",
            objectKey: key,
            mimeType: info.mimeType,
            byteSize: (await stat(output)).size,
            durationMs: info.durationMs,
            width: info.width,
            height: info.height,
          },
        });
        const reel = await createReel(db, accountId, {
          mediaId: media.id,
          draft: true,
          trim: { startMs: 0, endMs: info.durationMs },
        });
        return { reelId: reel.id };
      } catch (error) {
        await db.media.deleteMany({ where: { objectKey: key, postId: null } });
        await storage.remove(key);
        throw error;
      }
    },

    // Сабти бе қисми охирин (браузер баста шуд) ва сабтҳои 30-рӯза.
    async sweep() {
      const waiting = await db.liveRecording.findMany({
        where: {
          state: { in: ["RECORDING", "PROCESSING"] },
          live: {
            status: "ENDED",
            endedAt: { lt: new Date(now().getTime() - WAIT) },
          },
        },
        select: { liveId: true },
      });
      for (const { liveId } of waiting)
        await inTurn(liveId, () => build(liveId));
      const old = await db.liveRecording.findMany({
        where: { expiresAt: { lte: now() } },
      });
      for (const row of old) await drop(row);
    },
    async removeAll(accountId) {
      const rows = await db.liveRecording.findMany({
        where: { live: { ownerId: accountId } },
      });
      for (const row of rows) await drop(row);
    },
  };
}
