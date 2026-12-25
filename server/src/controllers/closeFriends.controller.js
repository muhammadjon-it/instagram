import { createCloseFriendsService } from "../services/closeFriends.js";
import { ok } from "../utils/respond.js";

export const getCloseFriends = async ({ db, actorId, query }) =>
  ok(await createCloseFriendsService(db).list(actorId, query));
export const addCloseFriend = async ({ db, actorId, params }) =>
  ok(await createCloseFriendsService(db).add(actorId, params.accountId));
export const removeCloseFriend = async ({ db, actorId, params }) =>
  ok(await createCloseFriendsService(db).remove(actorId, params.accountId));
