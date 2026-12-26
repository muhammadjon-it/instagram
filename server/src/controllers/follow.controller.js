import { createFollowService } from "../services/follow.js";
import { suggestAccounts } from "../services/recommend.js";
import { ok } from "../utils/respond.js";

export const requestFollow = async ({ db, actorId, body }) =>
  ok(
    await createFollowService(db).request(
      actorId,
      body.followingId,
      body.fromPostId,
    ),
  );
export const removeFollow = async ({ db, actorId, params }) =>
  ok(await createFollowService(db).remove(actorId, params.id));
export const removeFollower = async ({ db, actorId, params }) =>
  ok(await createFollowService(db).remove(params.id, actorId));
export const getRequests = async ({ db, actorId, query }) =>
  ok(await createFollowService(db).requests(actorId, query));
export const getSuggestions = async ({ db, actorId }) =>
  ok(await suggestAccounts(db, actorId));
export const decideFollow = async ({ db, actorId, body }) =>
  ok(
    await createFollowService(db).decide(
      body.followerId,
      actorId,
      body.accepted,
    ),
  );
