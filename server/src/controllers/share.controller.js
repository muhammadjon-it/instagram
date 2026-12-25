import { createShareService } from "../services/share.js";
import { ok } from "../utils/respond.js";

const service = ({ db, now, live }) =>
  createShareService(db, {
    now,
    watching: (accountId, id) => live?.isWatching(accountId, id) ?? false,
  });

export async function sendShare(ctx) {
  const { sent, failed } = await service(ctx).send(ctx.actorId, ctx.body);
  for (const { id, duplicate } of sent)
    if (!duplicate) ctx.afterCommit(() => ctx.chatEvents.message(id));
  return ok({
    sent: sent.map(({ accountId, conversationId }) => ({
      accountId,
      conversationId,
    })),
    failed,
  });
}
export const getSharePeople = async (ctx) =>
  ok(await service(ctx).people(ctx.actorId, ctx.query));
