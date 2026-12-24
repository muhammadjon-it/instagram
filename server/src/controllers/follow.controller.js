import { createFollowService } from "../services/follow.js";
import { ok } from "../utils/respond.js";

export const requestFollow = async ({ db, actorId, body }) =>
  ok(await createFollowService(db).request(actorId, body.followingId));
export const removeFollow = async ({ db, actorId, params }) =>
  ok(await createFollowService(db).remove(actorId, params.id));
export const decideFollow = async ({ db, actorId, body }) =>
  ok(
    await createFollowService(db).decide(
      body.followerId,
      actorId,
      body.accepted,
    ),
  );
