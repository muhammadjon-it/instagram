import {
  createPost,
  deletePost,
  editPost,
  pendingPosts,
  retryPost,
} from "../services/post.js";
import { ok } from "../utils/respond.js";

const enqueue = (post, { pipeline, afterCommit }) =>
  afterCommit(() => post.media.forEach((file) => pipeline.enqueue(file.id)));

export const createPostHandler = async (ctx) => {
  const post = await createPost(ctx.db, ctx.actorId, ctx.body);
  enqueue(post, ctx);
  return ok(post, 201);
};
export const getPendingPosts = async ({ db, actorId }) =>
  ok(await pendingPosts(db, actorId));
export const updatePost = async ({ db, actorId, params, body }) =>
  ok(await editPost(db, actorId, params.id, body));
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
