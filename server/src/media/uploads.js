import { withTransaction } from "../db/transaction.js";
import { appError, forbidden, invalid } from "../utils/errors.js";
import { lockPosts, retryPublications } from "../services/publication.js";
import { probeMedia } from "./probe.js";
import { mediaRules, validateMedia } from "./validate.js";

// Контейнер метавонад чанд миллисонияи иловагӣ нависад; як сонияи пурра зиёд рад мешавад.
const DURATION_TOLERANCE_MS = 250;

const toUpload = (m) => ({
  id: m.id,
  kind: m.kind,
  mimeType: m.mimeType,
  byteSize: Number(m.byteSize),
  durationMs: m.durationMs,
  state: m.state,
  uploaded: Boolean(m.objectKey),
  failureCode: m.failureCode,
  canRetry: m.state === "FAILED",
});

export function createUploadService({ db, storage }) {
  const owned = async (client, id, accountId) => {
    const media = await client.media.findUnique({ where: { id } });
    if (media?.ownerId !== accountId) throw forbidden();
    return media;
  };
  const check = (input) => {
    const result = validateMedia(input);
    if (!result.ok) throw appError(400, result.code, result.fieldErrors);
  };
  return {
    async init(
      client,
      accountId,
      { kind, mimeType, byteSize, durationMs, effect = null },
    ) {
      check({ kind, mimeType, byteSize, durationMs });
      // Boomerang танҳо барои видеои Story аст (R-161).
      if (
        effect !== null &&
        !(
          effect === "BOOMERANG" &&
          kind === "story" &&
          mimeType.startsWith("video/")
        )
      )
        throw invalid("effect");
      return toUpload(
        await client.media.create({
          data: {
            ownerId: accountId,
            kind,
            effect,
            mimeType,
            byteSize,
            durationMs: mimeType.startsWith("image/") ? null : durationMs,
          },
        }),
      );
    },
    async receive(accountId, id, stream) {
      const media = await owned(db, id, accountId);
      if (media.objectKey) throw appError(409, "UPLOAD_ALREADY_RECEIVED");
      const { file, size } = await storage.receive(
        stream,
        Number(media.byteSize),
      );
      let objectKey;
      try {
        if (size !== Number(media.byteSize))
          throw appError(400, "MEDIA_SIZE_MISMATCH");
        const real = await probeMedia(file);
        if (!real)
          throw appError(400, "MEDIA_INVALID", { file: { code: "INVALID" } });
        const limit = mediaRules[media.kind].maxDurationMs;
        const durationMs =
          real.durationMs &&
          real.durationMs > limit &&
          real.durationMs <= limit + DURATION_TOLERANCE_MS
            ? limit
            : real.durationMs;
        check({
          kind: media.kind,
          mimeType: real.mimeType,
          byteSize: size,
          durationMs,
        });
        objectKey = await storage.commit(file);
        const saved = await db.media.updateMany({
          where: { id, objectKey: null },
          data: {
            objectKey,
            mimeType: real.mimeType,
            durationMs: durationMs ?? null,
            width: real.width,
            height: real.height,
          },
        });
        if (!saved.count) throw appError(409, "UPLOAD_ALREADY_RECEIVED");
      } catch (error) {
        await storage.discard(file).catch(() => {});
        if (objectKey) await storage.remove(objectKey).catch(() => {});
        throw error;
      }
      return toUpload(await owned(db, id, accountId));
    },
    async complete(client, accountId, id) {
      const media = await owned(client, id, accountId);
      if (!media.objectKey) throw appError(409, "UPLOAD_INCOMPLETE");
      await client.media.updateMany({
        // Draft-ро танҳо нашр ба навбат мегузорад (services/reel.js).
        where: {
          id,
          queuedAt: null,
          OR: [{ postId: null }, { post: { state: { not: "DRAFT" } } }],
        },
        data: { queuedAt: new Date() },
      });
      // Агар ҷавоби аввал гум шуда бошад, такрори complete файлро боз ба навбат мегузорад.
      const upload = toUpload(await owned(client, id, accountId));
      return { upload, queued: upload.state === "PROCESSING" };
    },
    async retry(client, accountId, id) {
      await owned(client, id, accountId);
      return withTransaction(client, async (tx) => {
        await lockPosts(tx, id);
        const reset = await tx.media.updateMany({
          where: { id, state: "FAILED" },
          data: {
            state: "PROCESSING",
            failureCode: null,
            queuedAt: new Date(),
          },
        });
        if (reset.count) await retryPublications(tx, id);
        return {
          upload: toUpload(await owned(tx, id, accountId)),
          queued: reset.count > 0,
        };
      });
    },
    async status(client, accountId, id) {
      return toUpload(await owned(client, id, accountId));
    },
  };
}
