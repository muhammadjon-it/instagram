import { placeNames, placePosts } from "../services/place.js";
import { ok } from "../utils/respond.js";

export const listPlaces = async ({ db, actorId, query }) =>
  ok({ places: await placeNames(db, actorId, query.q) });
export const listPlacePosts = async ({ db, actorId, query }) =>
  ok(await placePosts(db, actorId, query.name, query.cursor));
