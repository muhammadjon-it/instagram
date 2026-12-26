import { stat } from "node:fs/promises";
import { joinClips } from "./clips.js";
import { optimizeMedia } from "./optimize.js";
import { libraryPath } from "./library.js";
import { probeMedia } from "./probe.js";
import {
  extractSound,
  renderBoomerang,
  renderPoster,
  renderReel,
} from "./reelRender.js";
import { requireAudio } from "../services/audioAccess.js";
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
  render = renderReel,
  retryMs = 5000,
  sweepMs = 30_000,
}) {
  let tail = Promise.resolve();
  let closed = false;
  let sweeper;
  const waiting = new Set();
  // Видеоҳои кӯҳнае, ки Cover-ашон сохта нашуд: дар ин бозоғозӣ дигар кӯшиш намешавад.
  const skipped = new Set();
  const timers = new Set();

  // Натиҷаҳои як кор. Файли муваққатӣ ҳамеша меравад, файли ба анбор гузашта танҳо ҳангоми хато.
  function createOutputs() {
    const temps = [];
    const keys = [];
    return {
      keys,
      async temp() {
        const file = await storage.temp();
        temps.push(file);
        return file;
      },
      async commit(file) {
        const key = await storage.commit(file);
        keys.push(key);
        return key;
      },
      async undo() {
        for (const key of keys) await storage.remove(key).catch(() => {});
      },
      async clean() {
        for (const file of temps) await storage.discard(file).catch(() => {});
      },
    };
  }
  const isVideo = (media) => media.mimeType.startsWith("video/");
  const displayOf = (displayKey, copy) => ({
    displayKey,
    displayMimeType: copy.mimeType,
    displayByteSize: copy.byteSize,
    width: copy.width,
    height: copy.height,
  });

  async function makeCopy(media, outputs) {
    const output = await outputs.temp();
    if (media.effect === "BOOMERANG") {
      const copy = await renderBoomerang({
        input: await storage.local(media.objectKey),
        once: await outputs.temp(),
        output,
      });
      const { durationMs } = copy;
      const key = await outputs.commit(output);
      return { data: { ...displayOf(key, copy), durationMs } };
    }
    const copy = await optimize({
      input: await storage.local(media.objectKey),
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
    const data = useCopy ? displayOf(await outputs.commit(output), copy) : {};
    if (!media.post || !isVideo(media)) return { data };
    const file = await storage.local(data.displayKey ?? media.objectKey);
    return {
      data: { ...data, ...(await makePoster(file, outputs, media)) },
    };
  }

  // Акси пешнамоиши видеои пост: шабака пеш аз кушодан худи видеоро бор намекунад (R-073).
  async function makePoster(video, outputs, media) {
    const poster = await outputs.temp();
    // Интихоби муаллиф (017-AC1): кадр ё акси худаш. Бе интихоб кадри аввал.
    const cover = media.coverImageId
      ? await db.media.findUnique({ where: { id: media.coverImageId } })
      : null;
    await renderPoster({
      video,
      output: poster,
      atMs: media.coverAtMs ?? undefined,
      image: cover?.objectKey ? await storage.local(cover.objectKey) : null,
    });
    return { posterKey: await outputs.commit(poster) };
  }

  // Cover ва садои аслии Reel-и тайёр (ADR-0038).
  async function finishReel(media, outputs, video, hasSound) {
    const { id: postId, authorId, edit } = media.post;
    const poster = await outputs.temp();
    await renderPoster({
      video,
      output: poster,
      atMs: edit?.coverAtMs,
      image: edit?.cover?.objectKey
        ? await storage.local(edit.cover.objectKey)
        : null,
    });
    const data = { posterKey: await outputs.commit(poster) };
    // Видеои хомӯшкарда садои аслӣ надорад (018-AC13).
    const silent = edit?.videoVolume === 0 && edit.audioVolume === 0;
    if (!hasSound || edit?.withAudio || silent || media.post.ownAudio)
      return { data };
    const file = await outputs.temp();
    const sound = await extractSound({ video, output: file });
    const objectKey = await outputs.commit(file);
    return {
      data,
      save: (tx) =>
        tx.audio.create({
          data: {
            kind: "ORIGINAL",
            owner: { connect: { id: authorId } },
            sourcePost: { connect: { id: postId } },
            media: {
              create: {
                ownerId: authorId,
                kind: "audio",
                objectKey,
                mimeType: "audio/mp4",
                ...sound,
                state: "PUBLISHED",
              },
            },
          },
        }),
    };
  }

  // Клипҳо аввал як видеои асосӣ мешаванд, баъд роҳи муқаррарии Reel меравад (R-165).
  async function joinReel(media, outputs) {
    const output = await outputs.temp();
    const joined = await joinClips({
      clips: await Promise.all(
        media.post.clips.map(async ({ media: file, ...clip }) => ({
          ...clip,
          file: await storage.local(file.objectKey),
          isImage: !isVideo(file),
        })),
      ),
      temp: () => outputs.temp(),
      output,
    });
    const { size } = await stat(output);
    const objectKey = await outputs.commit(output);
    return { objectKey, byteSize: size, durationMs: joined.durationMs };
  }

  async function makeReel(media, outputs) {
    const { edit, audio, remixOf } = media.post;
    if (edit?.withAudio && !audio)
      throw Object.assign(new Error("AUDIO_UNAVAILABLE"), {
        failureCode: "AUDIO_UNAVAILABLE",
      });
    const original = remixOf?.media[0];
    const output = await outputs.temp();
    const copy = await render({
      input: await storage.local(media.objectKey),
      output,
      startMs: edit?.trimStartMs,
      endMs: edit?.trimEndMs ?? undefined,
      remix: original
        ? await storage.local(original.displayKey ?? original.objectKey)
        : null,
      audio: audio
        ? {
            file: audio.media
              ? await storage.local(audio.media.objectKey)
              : libraryPath(audio.file),
            startMs: edit?.audioStartMs ?? 0,
          }
        : null,
      videoVolume: edit?.videoVolume,
      audioVolume: edit?.audioVolume,
    });
    const displayKey = await outputs.commit(output);
    const rest = await finishReel(
      media,
      outputs,
      await storage.local(displayKey),
      copy.hasAudio,
    );
    return {
      ...rest,
      data: {
        ...displayOf(displayKey, copy),
        durationMs: copy.durationMs,
        ...rest.data,
      },
    };
  }

  // Садои нави Reel-и нашршуда: то анҷом нусхаи пешина намоён аст, дар хато он мемонад (018-AC14).
  async function swapAudio(media) {
    const { id, authorId, audioQueuedAt, nextAudio } = media.post;
    const { audioId, edit: change } = nextAudio;
    const outputs = createOutputs();
    const current = { id, audioQueuedAt };
    let old = [];
    let again = false;
    try {
      if (audioId) await requireAudio(db, authorId, audioId);
      const audio = audioId
        ? await db.audio.findUnique({
            where: { id: audioId },
            include: { media: true },
          })
        : null;
      const edit = { ...media.post.edit, ...change };
      const made = await makeReel(
        { ...media, post: { ...media.post, audio, edit } },
        outputs,
      );
      await db.$transaction(async (tx) => {
        await lockPosts(tx, media.id);
        // Муаллиф дар ин миён садои дигар интихоб кард ё Reel-ро ҳазф кард.
        const { count } = await tx.post.updateMany({
          where: current,
          data: { audioId, audioQueuedAt: null },
        });
        if (!count) return void (again = true);
        await tx.media.update({ where: { id: media.id }, data: made.data });
        await tx.reelEdit.upsert({
          where: { postId: id },
          create: { postId: id, ...change },
          update: change,
        });
        await made.save?.(tx);
        old = [media.displayKey, media.posterKey];
      });
      if (again) {
        await outputs.undo();
        queue.enqueue(media.id);
      }
    } catch (error) {
      old = [];
      await outputs.undo();
      logger.error("media.audio_failed", {
        mediaId: media.id,
        errorName: error.name,
        errorCode: error.code,
      });
      await db.post.updateMany({
        where: current,
        data: { audioQueuedAt: null, audioFailed: true },
      });
    } finally {
      await outputs.clean();
      for (const key of old) if (key) await storage.remove(key).catch(() => {});
      await removeOrphan(media.id, outputs.keys);
    }
  }

  const reelParts = {
    include: {
      clips: { orderBy: { position: "asc" }, include: { media: true } },
      edit: { include: { cover: true } },
      audio: { include: { media: true } },
      ownAudio: { select: { id: true } },
      remixOf: { include: { media: true } },
    },
  };

  async function process(mediaId) {
    const media = await db.media.findUnique({
      where: { id: mediaId },
      include: { post: reelParts },
    });
    // Draft то нашр коркард намешавад (010-AC24).
    if (media?.post?.state === "DRAFT") return;
    const isReel = media?.post?.kind === "REEL";
    if (isReel && media.state === "PUBLISHED" && media.post.audioQueuedAt)
      return swapAudio(media);
    // Видеои пеш аз 010, 012 ё намоишӣ: он тайёр аст, танҳо Cover (ва садои Reel) намерасад.
    const old =
      media?.post &&
      isVideo(media) &&
      media.state === "PUBLISHED" &&
      !media.posterKey;
    const clips = isReel && !media.objectKey && media.post.clips.length > 0;
    if (!(media?.objectKey || clips) || !(media.state === "PROCESSING" || old))
      return;
    const outputs = createOutputs();
    try {
      const joined = clips ? await joinReel(media, outputs) : null;
      const source = { ...media, ...joined };
      const file = await storage.local(media.displayKey ?? source.objectKey);
      const finish = async () =>
        isReel
          ? finishReel(media, outputs, file, (await probeMedia(file))?.hasAudio)
          : { data: await makePoster(file, outputs, media) };
      const made = old
        ? await finish()
        : await (isReel ? makeReel : makeCopy)(source, outputs);
      await db.$transaction(async (tx) => {
        await lockPosts(tx, mediaId);
        // Сатр набошад, муаллиф постро дар вақти коркард ҳазф кардааст.
        const { count } = await tx.media.updateMany({
          where: { id: mediaId },
          data: {
            state: "PUBLISHED",
            failureCode: null,
            ...joined,
            ...made.data,
          },
        });
        if (!count) return;
        await made.save?.(tx);
        await publishReady(tx, mediaId);
      });
    } catch (error) {
      await outputs.undo();
      if (old) skipped.add(mediaId);
      logger.error("media.processing_failed", {
        mediaId,
        errorName: error.name,
        errorCode: error.code,
      });
      await db.$transaction(async (tx) => {
        await lockPosts(tx, mediaId);
        await tx.media.updateMany({
          where: { id: mediaId, state: "PROCESSING" },
          data: {
            state: "FAILED",
            failureCode: error.failureCode ?? "MEDIA_PROCESSING_FAILED",
          },
        });
        await failPublications(tx, mediaId);
      });
    } finally {
      await outputs.clean();
      await removeOrphan(mediaId, [media.objectKey, ...outputs.keys]);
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
      const sounds = await db.media.findMany({
        where: { state: "PUBLISHED", post: { audioQueuedAt: { not: null } } },
        select: { id: true },
      });
      // Видеоҳои кӯҳна баъди корҳои нав.
      const old = await db.media.findMany({
        where: {
          state: "PUBLISHED",
          posterKey: null,
          objectKey: { not: null },
          postId: { not: null },
          mimeType: { startsWith: "video/" },
        },
        orderBy: { createdAt: "desc" },
        select: { id: true },
      });
      for (const { id } of [...rows, ...sounds, ...old])
        if (!skipped.has(id)) queue.enqueue(id);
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
