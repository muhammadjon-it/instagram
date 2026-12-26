import { createAdService } from "../services/ads.js";
import { ok } from "../utils/respond.js";

export const getAds = async ({ db, now, actorId }) =>
  ok(await createAdService(db, { now }).mine(actorId));
export const createAd = async ({ db, now, actorId, body }) =>
  ok(await createAdService(db, { now }).create(actorId, body), 201);
export const changeAd = async ({ db, now, actorId, params, body }) =>
  ok(await createAdService(db, { now }).change(actorId, params.id, body));
export const getNextAds = async ({ db, now, actorId }) =>
  ok(await createAdService(db, { now }).next(actorId));
export const viewAd = async ({ db, now, actorId, params }) =>
  ok(await createAdService(db, { now }).view(actorId, params.id));
