import { createChannelService } from "../services/channel.js";
import { createConversationService } from "../services/conversation.js";
import { ok } from "../utils/respond.js";

const channels = ({ db, now, channelMinFollowers }) =>
  createChannelService(db, { now, minFollowers: channelMinFollowers });
const summary = ({ db, live, now, actorId }, id) =>
  createConversationService(db, {
    now,
    online: (accountId) => live?.isOnline(accountId) ?? false,
  }).summary(id, actorId);

export const getChannels = async (ctx) =>
  ok(await channels(ctx).list(ctx.actorId, ctx.query.accountId));
export const createChannel = async (ctx) => {
  const { id, eventId } = await channels(ctx).create(ctx.actorId, ctx.body);
  ctx.afterCommit(() => ctx.chatEvents.message(eventId));
  return ok(await summary(ctx, id), 201);
};
const changed = (action) => async (ctx) => {
  const { id } = await channels(ctx)[action](ctx.params.id, ctx.actorId);
  ctx.afterCommit(() =>
    action === "leave"
      ? ctx.chatEvents.everyone(id)
      : ctx.chatEvents.chat(id, ctx.actorId),
  );
  return ok(await summary(ctx, id));
};
export const joinChannel = changed("join");
export const leaveChannel = changed("leave");
export const getChannelMembers = async (ctx) =>
  ok(await channels(ctx).members(ctx.params.id, ctx.actorId, ctx.query));
export const removeChannelMember = async (ctx) => {
  const { id, accountId } = ctx.params;
  await channels(ctx).remove(id, ctx.actorId, accountId);
  ctx.afterCommit(() => ctx.chatEvents.chat(id, accountId));
  return ok(await summary(ctx, id));
};
