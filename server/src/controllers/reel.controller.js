import { renderPoster } from "../media/reelRender.js";
import {
  changeCover,
  createReel,
  downloadableReel,
  draftReels,
  editReel,
  publishReel,
  readReel,
  reelSubtitles,
} from "../services/reel.js";
import { readTemplate } from "../services/reelClips.js";
import { parseSubtitles } from "../services/subtitles.js";
import { openTrial } from "../services/trial.js";
import { createReelFeed } from "../services/reelFeed.js";
import { createViewService } from "../services/view.js";
import { ok } from "../utils/respond.js";
import { sendFile } from "./media.controller.js";

const enqueue = (reel, { pipeline, afterCommit }) =>
  afterCommit(() => reel.media.forEach((file) => pipeline.enqueue(file.id)));

export const listReels = async ({ db, actorId, query, rankedLists }) =>
  ok(await createReelFeed(db, rankedLists).list(actorId, query));
export const getReel = async ({ db, actorId, params }) =>
  ok(await readReel(db, params.id, actorId));
export const getTemplate = async ({ db, actorId, params }) =>
  ok(await readTemplate(db, params.id, actorId));
export const getSubtitles = async ({ db, actorId, params }) =>
  ok(await reelSubtitles(db, params.id, actorId));
export const checkSubtitles = async ({ body }) => ok(parseSubtitles(body.text));
export const postTrialOpen = async ({ db, actorId, params }) => {
  await openTrial(db, actorId, params.id);
  return ok(await readReel(db, params.id, actorId));
};
export const getDrafts = async ({ db, actorId }) =>
  ok(await draftReels(db, actorId));

export const postReel = async (ctx) => {
  const reel = await createReel(ctx.db, ctx.actorId, ctx.body);
  if (reel.state === "PROCESSING") enqueue(reel, ctx);
  return ok(reel, 201);
};
export const publishDraft = async (ctx) => {
  const reel = await publishReel(ctx.db, ctx.actorId, ctx.params.id);
  enqueue(reel, ctx);
  return ok(reel, 202);
};

// Cover-и нашршуда алоҳида иваз мешавад: он файли нав месозад, пас дар дохили транзаксия намеравад.
export const patchReel = async (ctx) => {
  const { db, actorId, params, body, storage, logger } = ctx;
  const { cover, ...rest } = body;
  const current = await readReel(db, params.id, actorId);
  if (cover === undefined || current.edit)
    return ok(await editReel(db, actorId, params.id, body));
  let made;
  const file = await storage.temp();
  try {
    const { reel, removed } = await changeCover(
      db,
      actorId,
      params.id,
      cover,
      async (video, image, atMs) => {
        await renderPoster({
          video: await storage.local(video),
          image: image && (await storage.local(image)),
          output: file,
          atMs,
        });
        made = await storage.commit(file);
        return made;
      },
    );
    for (const key of removed)
      await storage.remove(key).catch((error) =>
        logger.error("media.remove_failed", {
          errorName: error.name,
          errorCode: error.code,
        }),
      );
    made = null;
    return ok(
      Object.keys(rest).length
        ? await editReel(db, actorId, params.id, rest)
        : reel,
    );
  } finally {
    await storage.discard(file).catch(() => {});
    if (made) await storage.remove(made).catch(() => {});
  }
};

export const downloadReel = async (ctx) => {
  const file = await downloadableReel(ctx.db, ctx.params.id, ctx.actorId);
  return sendFile(ctx, file, {
    "content-disposition": `attachment; filename="${file.name}"`,
  });
};

export const startView = async ({ db, actorId, params }) =>
  ok(await createViewService(db).start(actorId, params.id), 201);
export const updateView = async ({ db, actorId, params, body }) =>
  ok(
    await createViewService(db).progress(
      actorId,
      params.viewId,
      body.watchedMs,
    ),
  );
export const getHistory = async ({ db, actorId, query }) =>
  ok(await createViewService(db).history(actorId, query));
export const clearHistory = async ({ db, actorId, params }) =>
  ok(await createViewService(db).clear(actorId, params.postId));
