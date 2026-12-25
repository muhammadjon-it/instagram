import { readBar } from "../services/storyBar.js";
import { createStoryService } from "../services/story.js";
import { ok } from "../utils/respond.js";

export const createStory = async ({ db, actorId, body }) =>
  ok(await createStoryService(db).create(actorId, body), 201);
export const getStory = async ({ db, actorId, params }) =>
  ok(await createStoryService(db).get(actorId, params.id));
export const getBar = async ({ db, actorId, query }) =>
  ok(await readBar(db, actorId, query.cursor));
export const getAccountStories = async ({ db, actorId, params }) =>
  ok(await createStoryService(db).ofAccount(actorId, params.accountId));
export const getArchivedStories = async ({ db, actorId, query }) =>
  ok(await createStoryService(db).archive(actorId, query.cursor));
export const getPendingStories = async ({ db, actorId }) =>
  ok(await createStoryService(db).pending(actorId));

export const removeStory = async ({
  db,
  actorId,
  params,
  storage,
  logger,
  afterCommit,
}) => {
  const keys = await createStoryService(db).remove(actorId, params.id);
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
  return ok({ id: params.id });
};

export const seeStory = async ({ db, actorId, params }) =>
  ok(await createStoryService(db).see(actorId, params.id));
export const likeStory = async ({ db, actorId, params }) =>
  ok(await createStoryService(db).like(actorId, params.id));
export const unlikeStory = async ({ db, actorId, params }) =>
  ok(await createStoryService(db).unlike(actorId, params.id));
export const getViewers = async ({ db, actorId, params, query }) =>
  ok(await createStoryService(db).viewers(actorId, params.id, query.cursor));

export const answerStory = async ({ db, actorId, params, body, headers }) =>
  ok(
    await createStoryService(db).answer(
      actorId,
      params.id,
      params.elementId,
      body,
      headers["idempotency-key"],
    ),
  );
export const getAnswers = async ({ db, actorId, params, query }) =>
  ok(
    await createStoryService(db).answers(
      actorId,
      params.id,
      params.elementId,
      query.cursor,
    ),
  );
