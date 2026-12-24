import { createLikeService } from "../services/like.js";
import { ok } from "../utils/respond.js";

export const like = async ({ db, actorId, body }) =>
  ok(await createLikeService(db).like(String(body.postId), actorId));
export const unlike = async ({ db, actorId, body }) =>
  ok(await createLikeService(db).unlike(String(body.postId), actorId));
