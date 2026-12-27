import { reportedMedia } from "../services/adminContent.js";
import { createAdminDecisions } from "../services/adminDecisions.js";
import { createAdminReports } from "../services/adminReports.js";
import { createAdminUsers } from "../services/adminUsers.js";
import { ok } from "../utils/respond.js";
import { sendFile } from "./media.controller.js";

export const setLanguage = async (ctx) =>
  ok(await createAdminUsers(ctx).setLanguage(ctx.actorId, ctx.body.language));
export const getStats = async (ctx) =>
  ok(await createAdminReports(ctx).stats(ctx.actorId));
export const getReports = async (ctx) =>
  ok(await createAdminReports(ctx).list(ctx.query));
export const getReport = async (ctx) =>
  ok(await createAdminReports(ctx).read(ctx.params));

export async function decide(ctx) {
  const { chat, messageId } = await createAdminDecisions(ctx).decide(
    ctx.actorId,
    ctx.params,
    ctx.body,
  );
  if (chat) await ctx.chatEvents?.message(messageId, "message:changed");
  return ok({ ok: true });
}

export const getUsers = async (ctx) =>
  ok(await createAdminUsers(ctx).list(ctx.query));

export async function banAccount(ctx) {
  const { ended, groups } = await createAdminDecisions(ctx).ban(
    ctx.actorId,
    ctx.params.id,
    ctx.body,
  );
  ctx.live?.closeSessions(ended);
  for (const id of groups) ctx.chatEvents?.everyone(id);
  return ok({ ok: true });
}
export async function unbanAccount(ctx) {
  await createAdminDecisions(ctx).unban(ctx.actorId, ctx.params.id);
  return ok({ ok: true });
}
export const getActions = async (ctx) =>
  ok(await createAdminUsers(ctx).actions(ctx.query.cursor));

export const readReportedMedia = async (ctx) =>
  sendFile(ctx, await reportedMedia(ctx.db, ctx.params.id));
export const readReportedPoster = async (ctx) =>
  sendFile(ctx, await reportedMedia(ctx.db, ctx.params.id, true));
