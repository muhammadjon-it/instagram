import {
  archivedPosts,
  archivePost,
  createPost,
  deletePost,
  editPost,
  pendingPosts,
  publishPostNow,
  retryPost,
  scheduledPosts,
} from "../services/post.js";
import { answerCollab } from "../services/collab.js";
import { removeMyTag, updateMyTag } from "../services/postDetails.js";
import { saveSlides } from "../services/slides.js";
import { translateCaption } from "../services/translation.js";
import { ok } from "../utils/respond.js";

const enqueue = (post, { pipeline, afterCommit }) =>
  afterCommit(() => post.media.forEach((file) => pipeline.enqueue(file.id)));

export const createPostHandler = async (ctx) => {
  const post = await createPost(ctx.db, ctx.actorId, ctx.body);
  enqueue(post, ctx);
  return ok(post, 201);
};
export const updateTag = async ({ db, actorId, params, body }) =>
  ok(await updateMyTag(db, actorId, params.id, body));
export const untagMe = async ({ db, actorId, params }) =>
  ok(await removeMyTag(db, actorId, params.id));
export const translate = async ({ db, actorId, params, body }) =>
  ok(await translateCaption(db, actorId, params.id, body.language));
export const getPendingPosts = async ({ db, actorId }) =>
  ok(await pendingPosts(db, actorId));
export const getArchivedPosts = async ({ db, actorId, query }) =>
  ok(await archivedPosts(db, actorId, query.cursor));
export const archive =
  (archived) =>
  async ({ db, actorId, params }) =>
    ok(await archivePost(db, actorId, params.id, archived));
export const updatePost = async (ctx) => {
  const post = await editPost(ctx.db, ctx.actorId, ctx.params.id, ctx.body);
  // Садои нави Reel дар навбати коркард сохта мешавад (018-AC14).
  if (post.audioChange === "PENDING") enqueue(post, ctx);
  return ok(post);
};
// Тартиб ё ҳазфи слайдҳо (R-193). Файли слайди гирифташуда баъди commit меравад.
export const arrangeSlides = async (ctx) => {
  const { db, actorId, params, body, storage, logger, afterCommit } = ctx;
  const { post, keys } = await saveSlides(db, actorId, params.id, body.ids);
  afterCommit(() =>
    keys.forEach((key) =>
      storage
        .remove(key)
        .catch((error) =>
          logger.error("media.remove_failed", { errorName: error.name }),
        ),
    ),
  );
  return ok(post);
};
export const getScheduledPosts = async ({ db, actorId }) =>
  ok(await scheduledPosts(db, actorId));
export const publishNow = async ({ db, actorId, params }) =>
  ok(await publishPostNow(db, actorId, params.id));
export const answerCollaboration =
  (accept) =>
  async ({ db, actorId, params }) =>
    ok(await answerCollab(db, actorId, params.id, accept));
export const removePost = async ({
  db,
  actorId,
  params,
  storage,
  logger,
  afterCommit,
}) => {
  const keys = await deletePost(db, actorId, params.id);
  // Агар FFmpeg файлро ҳоло нигоҳ дорад, баъди анҷом pipeline онро мебардорад.
  afterCommit(() =>
    keys.forEach((key) =>
      storage.remove(key).catch((error) =>
        logger.error("media.remove_failed", {
          errorName: error.name,
          errorCode: error.code,
        }),
      ),
    ),
  );
  return ok({ id: params.id });
};
export const retryPostHandler = async (ctx) => {
  const { post, queued } = await retryPost(ctx.db, ctx.actorId, ctx.params.id);
  if (queued) enqueue(post, ctx);
  return ok(post, 202);
};
