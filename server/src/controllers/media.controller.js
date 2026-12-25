import { readableMedia, readablePoster } from "../services/media.js";
import { appError, errorBody } from "../utils/errors.js";

// "bytes=a-b", "bytes=a-" ё "bytes=-n". null: сарлавҳа нест ё нофаҳмост, файл пурра меравад.
export function parseRange(header, size) {
  const [, from, to] = /^bytes=(\d*)-(\d*)$/.exec(header ?? "") ?? [];
  if (from === undefined || (!from && !to)) return null;
  if (from && to && Number(to) < Number(from)) return null;
  const start = from ? Number(from) : Math.max(0, size - Number(to));
  const end = from && to ? Math.min(Number(to), size - 1) : size - 1;
  return start < size ? { start, end } : "unsatisfiable";
}

// Бе Range браузер дар хатти вақти видео ҳаракат карда наметавонад.
export async function sendFile(
  { storage, headers },
  { objectKey, mimeType },
  extra = {},
) {
  const size = await storage.size(objectKey);
  const range = parseRange(headers.range, size);
  const common = {
    "accept-ranges": "bytes",
    "cache-control": "private, no-store",
    "x-content-type-options": "nosniff",
    ...extra,
  };
  if (range === "unsatisfiable")
    return {
      statusCode: 416,
      headers: { ...common, "content-range": `bytes */${size}` },
      body: errorBody(appError(416, "RANGE_NOT_SATISFIABLE")),
    };
  const { stream } = await storage.read(objectKey, range ?? {});
  return {
    statusCode: range ? 206 : 200,
    stream,
    headers: {
      ...common,
      "content-type": mimeType,
      "content-length": range ? range.end - range.start + 1 : size,
      ...(range && {
        "content-range": `bytes ${range.start}-${range.end}/${size}`,
      }),
    },
  };
}

export const readMedia = async (ctx) =>
  sendFile(ctx, await readableMedia(ctx.db, ctx.params.id, ctx.actorId));
export const readPoster = async (ctx) =>
  sendFile(ctx, await readablePoster(ctx.db, ctx.params.id, ctx.actorId));
