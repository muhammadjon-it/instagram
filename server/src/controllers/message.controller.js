import { createMessageService } from "../services/message.js";
import { translateMessage } from "../services/translation.js";
import { ok } from "../utils/respond.js";

export const sender = ({ db, now, live }) =>
  createMessageService(db, {
    now,
    watching: (accountId, id) => live?.isWatching(accountId, id) ?? false,
  });

// Ҷавоб барои фиристанда ва хабари зинда барои ҳарду. Такрор хабари дуюм намефиристад.
export async function deliver(
  { db, actorId, chatEvents, afterCommit },
  { id, duplicate },
) {
  if (!duplicate) afterCommit(() => chatEvents.message(id));
  return ok(
    await createMessageService(db).read(id, actorId),
    duplicate ? 200 : 201,
  );
}

export const sendMessage = async (ctx) =>
  deliver(
    ctx,
    await sender(ctx).send({
      conversationId: ctx.body.conversationId,
      body: ctx.body.body,
      mediaId: ctx.body.mediaId,
      card: ctx.body.card,
      replyToId: ctx.body.replyToId,
      senderId: ctx.actorId,
      clientMessageId:
        ctx.body.clientMessageId ?? ctx.headers["idempotency-key"],
    }),
  );

export const translate = async ({ db, actorId, params, body }) =>
  ok(await translateMessage(db, actorId, params.id, body.language));

async function changed({ db, actorId, params, chatEvents, afterCommit }) {
  afterCommit(() => chatEvents.message(params.id, "message:changed"));
  return ok(await createMessageService(db).read(params.id, actorId));
}
export async function editMessage(ctx) {
  await sender(ctx).edit(ctx.params.id, ctx.actorId, ctx.body.body);
  return changed(ctx);
}
export async function reactToMessage(ctx) {
  await sender(ctx).react(ctx.params.id, ctx.actorId, ctx.body.emoji ?? "");
  return changed(ctx);
}
export async function removeReaction(ctx) {
  await sender(ctx).react(ctx.params.id, ctx.actorId, null);
  return changed(ctx);
}
export async function unsendMessage(ctx) {
  const { storage, logger, afterCommit, actorId, params } = ctx;
  const keys = await sender(ctx).unsend(params.id, actorId);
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
  return changed(ctx);
}
