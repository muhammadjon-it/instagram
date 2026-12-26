import { createSaveService } from "../services/save.js";
import { ok } from "../utils/respond.js";

export const getSaves = async ({ db, actorId, query }) =>
  ok(await createSaveService(db).list(actorId, query));
export const savePost = async ({ db, actorId, body }) =>
  ok(await createSaveService(db).add(String(body.postId), actorId));
export const updateSave = async ({ db, actorId, params, body }) =>
  ok(await createSaveService(db).update(params.postId, actorId, body));
export const unsavePost = async ({ db, actorId, params }) =>
  ok(await createSaveService(db).remove(params.postId, actorId));
