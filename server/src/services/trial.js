import { withTransaction } from "../db/transaction.js";
import { appError, invalid } from "../utils/errors.js";
import { lockOwn } from "./post.js";

// Trial Reel танҳо барои ҳисоби Public маъно дорад: дар Private касе ғайр аз обуначӣ намебинад (022-AC12).
export async function readTrial(tx, authorId, value) {
  if (typeof value !== "boolean") throw invalid("trial");
  if (!value) return false;
  const { visibility } = await tx.account.findUniqueOrThrow({
    where: { id: authorId },
    select: { visibility: true },
  });
  if (visibility !== "PUBLIC") throw appError(409, "TRIAL_PUBLIC_ONLY");
  return true;
}

// Ба ҳама: аз ҳамин лаҳза дар профил ва лентаи обуначиён (022-AC11).
export async function openTrial(db, authorId, id) {
  return withTransaction(db, async (tx) => {
    const post = await lockOwn(tx, authorId, id);
    if (post.state !== "PUBLISHED") throw appError(409, "MEDIA_NOT_READY");
    const now = new Date();
    await tx.post.updateMany({
      where: { id, trial: true },
      data: { trial: false, publishedAt: now, createdAt: now },
    });
  });
}

// Омори хурд барои қарор: тамошо, одамон ва вақти миёна. Танҳо ба муаллиф.
export async function trialStats(db, ids) {
  if (!ids.length) return new Map();
  const [rows, people] = await Promise.all([
    db.postView.groupBy({
      by: ["postId"],
      where: { postId: { in: ids } },
      _count: { _all: true },
      _avg: { watchedMs: true },
    }),
    db.postView.groupBy({
      by: ["postId", "accountId"],
      where: { postId: { in: ids } },
    }),
  ]);
  return new Map(
    ids.map((id) => {
      const row = rows.find(({ postId }) => postId === id);
      return [
        id,
        {
          views: row?._count._all ?? 0,
          people: people.filter(({ postId }) => postId === id).length,
          averageMs: Math.round(row?._avg.watchedMs ?? 0),
        },
      ];
    }),
  );
}
