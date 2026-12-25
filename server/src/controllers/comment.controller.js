import { createCommentService } from "../services/comment.js";
import { ok } from "../utils/respond.js";

export const getComments = async ({ db, actorId, query }) =>
  ok(
    await createCommentService(db).list(
      String(query.postId),
      actorId,
      query.cursor,
    ),
  );
export const getReplies = async ({ db, actorId, params, query }) =>
  ok(await createCommentService(db).replies(params.id, actorId, query.cursor));
export const addComment = async ({ db, actorId, body }) =>
  ok(await createCommentService(db).create(actorId, body), 201);
export const removeComment = async ({ db, actorId, params }) =>
  ok(await createCommentService(db).remove(params.id, actorId));
export const manageComment = async ({ db, actorId, params, body }) =>
  ok(await createCommentService(db).manage(params.id, actorId, body));
export const likeComment = async ({ db, actorId, params }) =>
  ok(await createCommentService(db).like(params.id, actorId));
export const unlikeComment = async ({ db, actorId, params }) =>
  ok(await createCommentService(db).unlike(params.id, actorId));
