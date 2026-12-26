import { createScheduledService } from "../services/scheduled.js";
import { ok } from "../utils/respond.js";
import { deliver } from "./message.controller.js";

const service = ({ db, now, live }) =>
  createScheduledService(db, {
    now,
    watching: (accountId, id) => live?.isWatching(accountId, id) ?? false,
  });
// Танҳо дигар табҳои худи фиристанда хабар мегиранд.
const tellMe = ({ live, actorId, afterCommit }, conversationId) =>
  afterCommit(() => live?.emit(actorId, "scheduled", { conversationId }));

export const getScheduled = async (ctx) =>
  ok({
    scheduled: await service(ctx).list(ctx.params.id, ctx.actorId),
  });
export async function addScheduled(ctx) {
  const row = await service(ctx).create(ctx.params.id, ctx.actorId, ctx.body);
  tellMe(ctx, row.conversationId);
  return ok(row, 201);
}
export async function editScheduled(ctx) {
  const row = await service(ctx).update(ctx.params.id, ctx.actorId, ctx.body);
  tellMe(ctx, row.conversationId);
  return ok(row);
}
export async function removeScheduled(ctx) {
  const row = await service(ctx).remove(ctx.params.id, ctx.actorId);
  tellMe(ctx, row.conversationId);
  return ok({ id: row.id });
}
export async function sendScheduled(ctx) {
  const sent = await service(ctx).sendNow(ctx.params.id, ctx.actorId);
  const result = await deliver(ctx, sent);
  tellMe(ctx, result.body.conversationId);
  return result;
}
