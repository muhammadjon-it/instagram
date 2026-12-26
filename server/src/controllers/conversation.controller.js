import { createConversationService } from "../services/conversation.js";
import { setVanishing } from "../services/vanish.js";
import { ok } from "../utils/respond.js";

const service = ({ db, live, now }) =>
  createConversationService(db, {
    now,
    online: (id) => live?.isOnline(id) ?? false,
  });

export const getConversations = async (ctx) =>
  ok(await service(ctx).list(ctx.actorId, ctx.query));
export async function openConversation(ctx) {
  const { id } = await service(ctx).open(ctx.actorId, ctx.body.accountId);
  return ok(await service(ctx).summary(id, ctx.actorId));
}
export const searchConversations = async (ctx) =>
  ok(await service(ctx).search(ctx.actorId, ctx.query.q));
export const getConversation = async (ctx) =>
  ok(await service(ctx).read(ctx.params.id, ctx.actorId));
export const getMessages = async (ctx) =>
  ok(await service(ctx).messages(ctx.params.id, ctx.actorId, ctx.query));
export const getChanges = async (ctx) =>
  ok(await service(ctx).changes(ctx.params.id, ctx.actorId, ctx.query.since));
export const getFiles = async (ctx) =>
  ok(await service(ctx).files(ctx.params.id, ctx.actorId, ctx.query.cursor));

// Табҳои дигари ҳамин корбар низ нав мешаванд.
const tellMe = ({ params, actorId, chatEvents, afterCommit }) =>
  afterCommit(() => chatEvents.chat(params.id, actorId));

// Маҳкам, Mute, бойгонӣ, мавзӯъ (R-103, R-116)
export async function configureConversation(ctx) {
  const chat = await service(ctx).configure(
    ctx.params.id,
    ctx.actorId,
    ctx.body,
  );
  tellMe(ctx);
  return ok(chat);
}
// Паёмҳои худнестшаванда: реҷаро ҳар ду тараф мебинанд (R-171)
export async function vanishConversation(ctx) {
  const { db, params, actorId, body, now, chatEvents, afterCommit } = ctx;
  const id = await setVanishing(db, params.id, actorId, body.on, now?.());
  if (id) afterCommit(() => chatEvents.message(id));
  return ok(await service(ctx).summary(params.id, actorId));
}
export async function acceptConversation(ctx) {
  const chat = await service(ctx).accept(ctx.params.id, ctx.actorId);
  tellMe(ctx);
  return ok(chat);
}
export async function seeConversation(ctx) {
  const { params, actorId, chatEvents, afterCommit } = ctx;
  const seen = await service(ctx).seen(params.id, actorId);
  if (seen) {
    afterCommit(() => chatEvents.seen(params.id, actorId, seen));
    tellMe(ctx);
  }
  return ok({ id: params.id, unread: await service(ctx).unread(actorId) });
}
export async function clearConversation(ctx) {
  const result = await service(ctx).clear(ctx.params.id, ctx.actorId);
  tellMe(ctx);
  return ok(result);
}
