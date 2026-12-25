import { createRepostService } from "../services/repost.js";
import { ok } from "../utils/respond.js";

export const getReposts = async ({ db, actorId, query }) =>
  ok(
    await createRepostService(db).list(
      String(query.accountId),
      actorId,
      query.cursor,
    ),
  );
export const addRepost = async ({ db, actorId, body }) =>
  ok(await createRepostService(db).add(actorId, body));
export const removeRepost = async ({ db, actorId, params }) =>
  ok(await createRepostService(db).remove(params.postId, actorId));
