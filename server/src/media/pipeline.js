import { optimizeMedia } from "./optimize.js";
import {
  failPublications,
  lockPosts,
  publishReady,
} from "../services/publication.js";

// Навбат дар база нигоҳ дошта мешавад (state = PROCESSING ва queuedAt), пас баъди бозоғозӣ resume онро давом медиҳад.
export function createMediaPipeline({
  db,
  storage,
  logger,
  optimize = optimizeMedia,
  retryMs = 5000,
  sweepMs = 30_000,
}) {
  let tail = Promise.resolve();
  let closed = false;
  let sweeper;
  const waiting = new Set();
  const timers = new Set();

  async function process(mediaId) {
    const media = await db.media.findUnique({
      where: { id: mediaId },
      include: { post: { select: { aspect: true } } },
    });
    if (!media?.objectKey || media.state !== "PROCESSING") return;
    let output;
    let displayKey;
    try {
      output = await storage.temp();
      const copy = await optimize({
        input: storage.pathOf(media.objectKey),
        output,
        mimeType: media.mimeType,
        crop: media.post?.aspect
          ? {
              aspect: media.post.aspect,
              x: media.cropX ?? 0.5,
              y: media.cropY ?? 0.5,
              zoom: media.cropZoom ?? 1,
            }
          : undefined,
      });
      // Файли буридашуда ҳамеша нусха медиҳад, вагарна қисми пинҳонкарда дастрас мемонад (ADR-0032).
      const useCopy =
        copy.cropped || copy.required || copy.byteSize < Number(media.byteSize);
      if (useCopy) displayKey = await storage.commit(output);
      await db.$transaction(async (tx) => {
        await lockPosts(tx, mediaId);
        // Сатр набошад, муаллиф постро дар вақти коркард ҳазф кардааст.
        await tx.media.updateMany({
          where: { id: mediaId },
          data: {
            state: "PUBLISHED",
            failureCode: null,
            ...(useCopy
              ? {
                  displayKey,
                  displayMimeType: copy.mimeType,
                  displayByteSize: copy.byteSize,
                  width: copy.width,
                  height: copy.height,
                }
              : {}),
          },
        });
        await publishReady(tx, mediaId);
      });
    } catch (error) {
      if (displayKey) await storage.remove(displayKey).catch(() => {});
      logger.error("media.processing_failed", {
        mediaId,
        errorName: error.name,
        errorCode: error.code,
      });
      await db.$transaction(async (tx) => {
        await lockPosts(tx, mediaId);
        await tx.media.updateMany({
          where: { id: mediaId, state: "PROCESSING" },
          data: { state: "FAILED", failureCode: "MEDIA_PROCESSING_FAILED" },
        });
        await failPublications(tx, mediaId);
      });
    } finally {
      if (output) await storage.discard(output).catch(() => {});
      await removeOrphan(mediaId, [media.objectKey, displayKey]);
    }
  }

  // Дар вақти коркард файлро нест кардан мумкин набуд: онро баъди анҷом мебардорем.
  async function removeOrphan(mediaId, keys) {
    if (await db.media.count({ where: { id: mediaId } })) return;
    for (const key of keys) if (key) await storage.remove(key).catch(() => {});
  }

  // Агар база дастнорас бошад, ҳолатро навиштан мумкин нест: кор баъдтар худкор такрор мешавад.
  function later(mediaId) {
    if (closed) return;
    const timer = setTimeout(() => {
      timers.delete(timer);
      queue.enqueue(mediaId);
    }, retryMs);
    timer.unref();
    timers.add(timer);
  }

  const queue = {
    enqueue(mediaId) {
      if (closed || waiting.has(mediaId)) return;
      waiting.add(mediaId);
      tail = tail
        .then(async () => {
          waiting.delete(mediaId);
          if (!closed) await process(mediaId);
        })
        .catch((error) => {
          logger.error("media.queue_error", {
            mediaId,
            errorName: error.name,
            errorCode: error.code,
          });
          later(mediaId);
        });
    },
    async resume() {
      const rows = await db.media.findMany({
        where: { state: "PROCESSING", queuedAt: { not: null } },
        orderBy: { queuedAt: "asc" },
        select: { id: true },
      });
      for (const { id } of rows) queue.enqueue(id);
    },
    // Навбатро аз база ҳозир ва баъд мунтазам мехонад: агар база дер дастрас шавад, кор гум намешавад.
    start() {
      const sweep = () =>
        queue.resume().catch((error) =>
          logger.error("media.resume_failed", {
            errorName: error.name,
            errorCode: error.code,
          }),
        );
      sweep();
      sweeper = setInterval(sweep, sweepMs);
      sweeper.unref();
    },
    async idle() {
      await tail;
    },
    close() {
      closed = true;
      clearInterval(sweeper);
      for (const timer of timers) clearTimeout(timer);
    },
  };
  return queue;
}
