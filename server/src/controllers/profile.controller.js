import { createProfileService } from "../services/profile.js";
import { ok } from "../utils/respond.js";

export const getProfile = async ({ db, actorId, params }) =>
  ok(await createProfileService(db).get(params.id, actorId));
export const updateProfile = async ({ db, actorId, params, body }) =>
  ok(await createProfileService(db).update(params.id, actorId, body));
