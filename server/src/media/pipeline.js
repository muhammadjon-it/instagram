import { optimizeMedia } from './optimize.js';
import { failPublications, publishReady } from '../services/publication.js';

// Навбат дар база нигоҳ дошта мешавад (state = PROCESSING ва queuedAt), пас баъди бозоғозӣ resume онро давом медиҳад.
export function createMediaPipeline({ db, storage, logger, optimize = optimizeMedia }) {
  let tail = Promise.resolve();
  let closed = false;
  const waiting = new Set();

  async function process(mediaId) {
    const media = await db.media.findUnique({ where: { id: mediaId } });
    if (!media?.objectKey || media.state !== 'PROCESSING') return;
    const output = await storage.temp();
    let displayKey;
    try {
      const copy = await optimize({ input: storage.pathOf(media.objectKey), output, mimeType: media.mimeType });
      const smaller = copy.byteSize < Number(media.byteSize);
      if (smaller) displayKey = await storage.commit(output);
      await db.$transaction(async (tx) => {
        await tx.media.update({
          where: { id: mediaId },
          data: { state: 'PUBLISHED', failureCode: null, ...(smaller ? { displayKey, displayMimeType: copy.mimeType, displayByteSize: copy.byteSize, width: copy.width, height: copy.height } : {}) },
        });
        await publishReady(tx, mediaId);
      });
    } catch (error) {
      if (displayKey) await storage.remove(displayKey).catch(() => {});
      logger.error('media.processing_failed', { mediaId, errorName: error.name, errorCode: error.code });
      await db.$transaction(async (tx) => {
        await tx.media.updateMany({ where: { id: mediaId, state: 'PROCESSING' }, data: { state: 'FAILED', failureCode: 'MEDIA_PROCESSING_FAILED' } });
        await failPublications(tx, mediaId);
      });
    } finally {
      await storage.discard(output).catch(() => {});
    }
  }

  return {
    enqueue(mediaId) {
      if (closed || waiting.has(mediaId)) return;
      waiting.add(mediaId);
      tail = tail.then(async () => {
        waiting.delete(mediaId);
        if (!closed) await process(mediaId);
      }).catch((error) => logger.error('media.queue_error', { mediaId, errorName: error.name, errorCode: error.code }));
    },
    async resume() {
      const rows = await db.media.findMany({ where: { state: 'PROCESSING', queuedAt: { not: null } }, orderBy: { queuedAt: 'asc' }, select: { id: true } });
      for (const { id } of rows) this.enqueue(id);
    },
    async idle() { await tail; },
    close() { closed = true; },
  };
}
