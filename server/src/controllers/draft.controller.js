import { createDraftService } from "../services/draft.js";
import { ok } from "../utils/respond.js";

const removeFiles = (keys, { storage, logger, afterCommit }) =>
  afterCommit(() =>
    keys.forEach((key) =>
      storage.remove(key).catch((error) =>
        logger.error("media.remove_failed", {
          errorName: error.name,
          errorCode: error.code,
        }),
      ),
    ),
  );

export const listDrafts = async ({ db, actorId }) =>
  ok(await createDraftService(db).list(actorId));
export const getDraft = async ({ db, actorId, params }) =>
  ok(await createDraftService(db).get(actorId, params.id));
export const createDraft = async ({ db, actorId, body }) =>
  ok(await createDraftService(db).create(actorId, body), 201);
export const updateDraft = async (ctx) => {
  const { draft, keys } = await createDraftService(ctx.db).update(
    ctx.actorId,
    ctx.params.id,
    ctx.body,
  );
  removeFiles(keys, ctx);
  return ok(draft);
};
export const removeDraft = async (ctx) => {
  removeFiles(
    await createDraftService(ctx.db).remove(ctx.actorId, ctx.params.id),
    ctx,
  );
  return ok({ id: ctx.params.id });
};
