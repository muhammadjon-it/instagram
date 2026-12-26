import { createConversationService } from "../services/conversation.js";
import { createGroupService } from "../services/group.js";
import { ok } from "../utils/respond.js";

const groups = ({ db, now }) => createGroupService(db, { now });

// Сатри хурд ба чат меравад, ва рӯйхату ном дар ҳама равзанаҳо нав мешавад.
async function changed(ctx, { id, eventId, eventIds = [eventId] }, status) {
  const { db, live, now, actorId, chatEvents, afterCommit } = ctx;
  afterCommit(async () => {
    for (const event of eventIds) await chatEvents.message(event);
    await chatEvents.everyone(id);
  });
  const chats = createConversationService(db, {
    now,
    online: (accountId) => live?.isOnline(accountId) ?? false,
  });
  return ok(await chats.summary(id, actorId), status);
}

export const createGroup = async (ctx) =>
  changed(ctx, await groups(ctx).create(ctx.actorId, ctx.body), 201);
export const updateGroup = async (ctx) =>
  changed(ctx, await groups(ctx).update(ctx.params.id, ctx.actorId, ctx.body));
export const addMembers = async (ctx) =>
  changed(
    ctx,
    await groups(ctx).add(ctx.params.id, ctx.actorId, ctx.body.accountIds),
  );
export const removeMember = async (ctx) =>
  changed(
    ctx,
    await groups(ctx).remove(ctx.params.id, ctx.actorId, ctx.params.accountId),
  );
export const leaveGroup = async (ctx) =>
  changed(ctx, await groups(ctx).leave(ctx.params.id, ctx.actorId));
