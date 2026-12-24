import crypto from "node:crypto";
import { appError, invalid } from "../utils/errors.js";

const KEEP_MS = 24 * 60 * 60 * 1000;

export function requestFingerprint({ method, path, body }) {
  return crypto
    .createHash("sha256")
    .update(JSON.stringify([method, path, body ?? null]))
    .digest("hex");
}

// Амал ва сабти ҷавоби он дар як транзаксия мераванд. Қулфи калид дархости дуюми ҳамзамонро
// то анҷоми аввал интизор мекунад, баъд ҳамон ҷавобро медиҳад. Амали ноком сабт намешавад.
export async function runIdempotent({
  db,
  accountId,
  key,
  fingerprint,
  operation,
}) {
  if (typeof key !== "string" || !key || key.length > 200)
    throw invalid("idempotencyKey");
  return db.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`${accountId}:${key}`}, 0))`;
      const id = { accountId_key: { accountId, key } };
      const saved = await tx.idempotencyRecord.findUnique({ where: id });
      if (saved && Date.now() - saved.createdAt.getTime() < KEEP_MS) {
        if (saved.fingerprint !== fingerprint)
          throw appError(422, "IDEMPOTENCY_KEY_REUSED");
        return { statusCode: saved.statusCode, body: saved.body };
      }
      await tx.idempotencyRecord.deleteMany({
        where: { accountId, createdAt: { lt: new Date(Date.now() - KEEP_MS) } },
      });
      const result = await operation(tx);
      await tx.idempotencyRecord.create({
        data: {
          accountId,
          key,
          fingerprint,
          statusCode: result.statusCode,
          body: JSON.parse(JSON.stringify(result.body)),
        },
      });
      return result;
    },
    { maxWait: 10_000, timeout: 15_000 },
  );
}
