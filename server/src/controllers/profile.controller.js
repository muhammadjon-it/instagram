import { createFollowService } from "../services/follow.js";
import { createProfileService, taggedContent } from "../services/profile.js";
import { createProfileContentService } from "../services/profileContent.js";
import { createRestrictionService } from "../services/restriction.js";
import { ok } from "../utils/respond.js";

export const getProfile = async ({ db, actorId, params }) =>
  ok(await createProfileService(db).get(params.id, actorId));
export const getProfileByUsername = async ({ db, actorId, params }) =>
  ok(await createProfileService(db).getByUsername(params.username, actorId));
export const updateProfile = async ({ db, actorId, params, body }) =>
  ok(await createProfileService(db).update(params.id, actorId, body));

export const getTagged = async ({ db, actorId, params, query }) =>
  ok(
    await taggedContent(db, params.id, actorId, {
      cursor: query.cursor,
      waiting: query.waiting === "1",
    }),
  );
export const getFollowers = async ({ db, actorId, params, query }) =>
  ok(await createFollowService(db).followers(params.id, actorId, query));
export const getFollowing = async ({ db, actorId, params, query }) =>
  ok(await createFollowService(db).following(params.id, actorId, query));

export const getProfileContent = async ({ db, actorId, params, query }) =>
  ok(
    await createProfileContentService(db).list(
      params.id,
      actorId,
      params.kind,
      query.cursor,
    ),
  );
export const arrangeGrid = async ({ db, actorId, params, body }) =>
  ok(
    await createProfileContentService(db).arrange(params.id, actorId, body.ids),
  );
export const resetGrid = async ({ db, actorId, params }) =>
  ok(await createProfileContentService(db).byDate(params.id, actorId));
export const setPin =
  (pinned) =>
  async ({ db, actorId, params }) =>
    ok(
      await createProfileContentService(db).pin(
        params.id,
        actorId,
        params.kind,
        params.itemId,
        pinned,
      ),
    );

export const getBlocked = async ({ db, actorId, query }) =>
  ok(await createRestrictionService(db).blocked(actorId, query));
export const updateRestriction = async ({ db, actorId, params, body }) =>
  ok(await createRestrictionService(db).update(actorId, params.id, body));
