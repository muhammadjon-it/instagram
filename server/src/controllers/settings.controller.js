import { createActivityService } from "../services/activity.js";
import { createExportService } from "../services/dataExport.js";
import { createSecurityService } from "../services/security.js";
import { createSettingsService } from "../services/settings.js";
import { readCookie, themeCookie, ticketCookie } from "../utils/cookies.js";
import { ok, withCookies } from "../utils/respond.js";

export const getSettings = async ({ db, actorId }) =>
  ok(await createSettingsService(db).read(actorId));

export const getActivity = async ({ db, actorId, params, query }) =>
  ok(await createActivityService(db).list(actorId, params.kind, query.cursor));

export async function updateSettings(ctx) {
  const settings = await createSettingsService(ctx.db).update(
    ctx.actorId,
    ctx.body,
  );
  if ("activeStatus" in ctx.body)
    ctx.afterCommit(() => ctx.live.tellPresence(ctx.actorId));
  return withCookies(ok(settings), themeCookie(settings.theme, ctx));
}

export async function reportProblem({ db, actorId, body }) {
  await createSettingsService(db).report(actorId, body.text);
  return ok({ ok: true }, 201);
}

export async function startExport(ctx) {
  await createSecurityService(ctx).requirePassword(
    ctx.actorId,
    ctx.body.password,
  );
  const { ticket, parts } = await createExportService(ctx).start(ctx.actorId);
  return withCookies(ok({ parts }), ticketCookie(ticket, ctx));
}

export async function downloadExport(ctx) {
  const { stream, size, name } = await createExportService(ctx).part(
    ctx.actorId,
    readCookie(ctx.headers, "ig_ticket"),
    ctx.params.part,
  );
  return {
    statusCode: 200,
    stream,
    headers: {
      "content-type": "application/zip",
      "content-length": size,
      "content-disposition": `attachment; filename="${name}"`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  };
}
