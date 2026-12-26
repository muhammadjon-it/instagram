import { withTransaction } from "../db/transaction.js";
import { appError, invalid } from "../utils/errors.js";
import { announce, createPublicationService } from "./publication.js";

const DAY = 86_400_000;
const MIN_DELAY = 60_000;
const MAX_DELAY = 30 * DAY;
const MAX_PER_DAY = 25;
// Вақти роҳи дархост, мисли паёми ба вақт мондашуда (013).
const SLACK = 5000;
const BATCH = 50;

// Вақти нашр бо UTC, аз 1 дақиқа то 30 рӯз, дар як рӯзи UTC то 25 нашр (018-AC5).
export async function readPublishAt(tx, authorId, value, postId) {
  if (value === undefined || value === null) return null;
  const time = typeof value === "string" ? new Date(value) : null;
  if (!time || Number.isNaN(time.getTime()) || !value.endsWith("Z"))
    throw invalid("publishAt");
  const delay = time - Date.now();
  if (delay < MIN_DELAY - SLACK) throw invalid("publishAt", "TOO_SOON");
  if (delay > MAX_DELAY) throw invalid("publishAt", "TOO_LATE");
  // Қулфи ҳисоб: ду равзанаи ҳамзамон аз ҳад намегузаранд.
  await tx.$queryRaw`SELECT "id" FROM "Account" WHERE "id" = ${authorId} FOR NO KEY UPDATE`;
  const day = Math.floor(time.getTime() / DAY) * DAY;
  const count = await tx.post.count({
    where: {
      authorId,
      publishAt: { gte: new Date(day), lt: new Date(day + DAY) },
      ...(postId && { id: { not: postId } }),
    },
  });
  if (count >= MAX_PER_DAY) throw appError(409, "SCHEDULE_LIMIT");
  return time;
}

// Гузариш танҳо аз SCHEDULED: ду кори ҳамзамон як постро ду бор нашр намекунанд (018-AC7).
export async function publishScheduled(tx, where) {
  const now = new Date();
  const count = await createPublicationService(tx, "post").transition(
    where,
    "SCHEDULED",
    "PUBLISHED",
    { publishedAt: now, createdAt: now },
  );
  if (count)
    await announce(
      tx,
      await tx.post.findUniqueOrThrow({ where: { id: where.id } }),
    );
  return count > 0;
}

export async function publishDue(db, now = new Date()) {
  const due = { publishAt: { lte: now } };
  const rows = await db.post.findMany({
    where: { state: "SCHEDULED", ...due },
    orderBy: [{ publishAt: "asc" }, { id: "asc" }],
    take: BATCH,
    select: { id: true },
  });
  for (const { id } of rows)
    await withTransaction(db, (tx) => publishScheduled(tx, { id, ...due }));
  return rows.length;
}
