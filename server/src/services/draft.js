import { withTransaction } from "../db/transaction.js";
import { appError, forbidden, invalid } from "../utils/errors.js";
import { keysOf, mediaKeys } from "./postFiles.js";

export const MAX_DRAFTS = 20;
const MAX_FILES = 20;
const MAX_DATA = 50_000;
const KINDS = ["POST", "STORY"];

const toDraft = (row) => ({
  id: row.id,
  kind: row.kind,
  data: row.data,
  updatedAt: row.updatedAt,
  media: row.media.map((file) => ({
    id: file.id,
    mimeType: file.mimeType,
    durationMs: file.durationMs,
    url: `/api/media/${file.id}`,
  })),
});
const include = { media: { orderBy: { createdAt: "asc" } } };

function readData(data) {
  if (data === null || typeof data !== "object" || Array.isArray(data))
    throw invalid("data");
  const text = JSON.stringify(data);
  // PostgreSQL аломати NUL-ро дар JSON нигоҳ дошта наметавонад.
  if (text.length > MAX_DATA || text.includes("\\u0000")) throw invalid("data");
  return data;
}

// Файлҳои Draft: танҳо худи муаллиф ва танҳо файле, ки ҳанӯз нашр нашудааст.
async function attach(tx, accountId, draftId, mediaIds) {
  if (
    !Array.isArray(mediaIds) ||
    mediaIds.length > MAX_FILES ||
    new Set(mediaIds).size !== mediaIds.length ||
    !mediaIds.every((id) => typeof id === "string")
  )
    throw invalid("mediaIds");
  const found = await tx.media.count({
    where: {
      id: { in: mediaIds },
      ownerId: accountId,
      postId: null,
      objectKey: { not: null },
      OR: [{ draftId: null }, { draftId }],
    },
  });
  if (found !== mediaIds.length) throw forbidden();
  await tx.media.updateMany({
    where: { id: { in: mediaIds } },
    data: { draftId },
  });
}

// Файлҳои аз Draft баромада, ки дар ҷои дигар истифода нашудаанд, нест мешаванд.
async function drop(tx, where) {
  const unused = {
    AND: [
      where,
      { postId: null, queuedAt: null },
      { stories: { none: {} }, messages: { none: {} }, audio: { is: null } },
    ],
  };
  const files = await tx.media.findMany({ where: unused, select: mediaKeys });
  await tx.media.deleteMany({
    where: { id: { in: files.map((file) => file.id) } },
  });
  return keysOf(files);
}

export function createDraftService(db) {
  const own = async (client, accountId, id) => {
    const row = await client.draft.findFirst({
      where: { id, accountId },
      include,
    });
    if (!row) throw forbidden();
    return row;
  };
  return {
    async list(accountId) {
      const rows = await db.draft.findMany({
        where: { accountId },
        orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
        include,
      });
      return { drafts: rows.map(toDraft) };
    },
    get: async (accountId, id) => toDraft(await own(db, accountId, id)),
    async create(accountId, { kind, data, mediaIds }) {
      if (!KINDS.includes(kind)) throw invalid("kind");
      return withTransaction(db, async (tx) => {
        // Қулфи ҳисоб: ду tab аз ҳад намегузарад.
        await tx.$queryRaw`SELECT "id" FROM "Account" WHERE "id" = ${accountId} FOR UPDATE`;
        if ((await tx.draft.count({ where: { accountId } })) >= MAX_DRAFTS)
          throw appError(409, "DRAFT_LIMIT");
        const { id } = await tx.draft.create({
          data: { accountId, kind, data: readData(data) },
        });
        await attach(tx, accountId, id, mediaIds);
        return toDraft(await own(tx, accountId, id));
      });
    },
    async update(accountId, id, { data, mediaIds }) {
      return withTransaction(db, async (tx) => {
        await own(tx, accountId, id);
        await tx.draft.update({
          where: { id },
          data: { data: readData(data) },
        });
        await attach(tx, accountId, id, mediaIds);
        const keys = await drop(tx, { draftId: id, id: { notIn: mediaIds } });
        return { draft: toDraft(await own(tx, accountId, id)), keys };
      });
    },
    async remove(accountId, id) {
      return withTransaction(db, async (tx) => {
        await own(tx, accountId, id);
        const keys = await drop(tx, { draftId: id });
        await tx.draft.delete({ where: { id } });
        return keys;
      });
    },
  };
}
