import { hidePost, unhidePost } from "../services/hiddenPost.js";
import { ok } from "../utils/respond.js";

export const hide = async ({ db, actorId, params }) =>
  ok(await hidePost(db, actorId, params.postId));
export const unhide = async ({ db, actorId, params }) =>
  ok(await unhidePost(db, actorId, params.postId));
