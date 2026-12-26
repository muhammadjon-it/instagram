import { readBar, readEnding } from "../services/storyBar.js";
import { createStoryService } from "../services/story.js";
import { createConversationService } from "../services/conversation.js";
import { requireActive } from "../services/storyAccess.js";
import { readChainStories } from "../services/storyChain.js";
import { setReminder } from "../services/storyReminder.js";
import { deliver, sender } from "./message.controller.js";
import { ok } from "../utils/respond.js";

export const createStory = async ({ db, actorId, body }) =>
  ok(await createStoryService(db).create(actorId, body), 201);
// aiLabel ҳамеша, элементҳо ва мусиқӣ танҳо дар 15 дақиқаи аввал.
export async function updateStory({ db, actorId, params, body }) {
  const stories = createStoryService(db);
  return ok(
    body.aiLabel === undefined
      ? await stories.edit(actorId, params.id, body)
      : await stories.label(params.id, actorId, body.aiLabel),
  );
}
export const untagStory = async ({ db, actorId, params }) =>
  ok(await createStoryService(db).untag(actorId, params.id));
export const watchStory = async ({ db, actorId, params, body }) =>
  ok(await createStoryService(db).watch(actorId, params.id, body.percent));
export const getChain = async ({ db, actorId, params, query }) =>
  ok(await readChainStories(db, actorId, params.chainId, query.cursor));
const remind =
  (on) =>
  async ({ db, actorId, params }) =>
    ok(await setReminder(db, actorId, params.id, params.elementId, on));
export const addReminder = remind(true);
export const removeReminder = remind(false);
export const getStory = async ({ db, actorId, params }) =>
  ok(await createStoryService(db).get(actorId, params.id));
export const getBar = async ({ db, actorId, query }) =>
  ok(await readBar(db, actorId, query.cursor));
export const getEnding = async ({ db, actorId }) =>
  ok(await readEnding(db, actorId));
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

// Ҷавоб ба Story паёми Direct бо корти он аст (R-118).
export async function replyStory(ctx) {
  const { db, actorId, params, body } = ctx;
  const story = await requireActive(db, params.id, actorId);
  const { id: conversationId } = await createConversationService(db).open(
    actorId,
    story.authorId,
  );
  return deliver(
    ctx,
    await sender(ctx).send({
      conversationId,
      senderId: actorId,
      clientMessageId: body.clientMessageId,
      body: body.body ?? "",
      card: { kind: "STORY", id: story.id },
      storyReply: true,
    }),
  );
}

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
