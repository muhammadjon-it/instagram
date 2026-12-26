import { createEmailConfirmService } from "../services/emailConfirm.js";
import { createSecurityService } from "../services/security.js";
import { createTwoFactorService } from "../services/twoFactor.js";
import { sessionId } from "../services/sessions.js";
import { readCookie, sessionCookie, ticketCookie } from "../utils/cookies.js";
import { ok, withCookies } from "../utils/respond.js";

const ticketToken = ({ headers }) => readCookie(headers, "ig_ticket");
const confirmPassword = (ctx) =>
  createSecurityService(ctx).requirePassword(ctx.actorId, ctx.body.password);

export const getSecurity = async (ctx) =>
  ok(await createTwoFactorService(ctx).status(ctx.actorId));

export async function changePassword(ctx) {
  const ended = await createSecurityService(ctx).changePassword(
    ctx.actorId,
    ctx.body,
  );
  ctx.live?.closeSessions(ended);
  return ctx.body.logoutAll
    ? withCookies(ok({ ok: true }), sessionCookie(null, ctx))
    : ok({ ok: true });
}

export async function startTwoFactor(ctx) {
  const account = await confirmPassword(ctx);
  const { ticket, ...body } = await createTwoFactorService(ctx).start(
    account,
    ctx.body.method,
    ticketToken(ctx),
  );
  return withCookies(ok(body, 202), ticketCookie(ticket, ctx));
}
export const resendTwoFactor = async (ctx) =>
  ok(
    await createTwoFactorService(ctx).resend(ctx.actorId, ticketToken(ctx)),
    202,
  );
export async function confirmTwoFactor(ctx) {
  const body = await createTwoFactorService(ctx).confirm(
    ctx.actorId,
    ticketToken(ctx),
    ctx.body.code,
  );
  return withCookies(ok(body), ticketCookie(null, ctx));
}
const emailSent = ({ token, email, resendInSeconds }, ctx) =>
  withCookies(ok({ email, resendInSeconds }, 202), ticketCookie(token, ctx));
export async function startEmail(ctx) {
  await confirmPassword(ctx);
  return emailSent(
    await createEmailConfirmService(ctx).start(
      ctx.actorId,
      ctx.body.email,
      ticketToken(ctx),
    ),
    ctx,
  );
}
export const resendEmail = async (ctx) =>
  emailSent(
    await createEmailConfirmService(ctx).resend(ctx.actorId, ticketToken(ctx)),
    ctx,
  );
export const confirmEmail = async (ctx) =>
  withCookies(
    ok(
      await createEmailConfirmService(ctx).confirm(
        ctx.actorId,
        ticketToken(ctx),
        ctx.body.code,
      ),
    ),
    ticketCookie(null, ctx),
  );
export async function disableTwoFactor(ctx) {
  await confirmPassword(ctx);
  await createTwoFactorService(ctx).disable(ctx.actorId);
  return ok({ ok: true });
}
export async function renewBackupCodes(ctx) {
  await confirmPassword(ctx);
  return ok(await createTwoFactorService(ctx).renewCodes(ctx.actorId));
}

export const getSessions = async (ctx) => {
  const token = readCookie(ctx.headers, "ig_session");
  return ok(
    await createSecurityService(ctx).sessions(
      ctx.actorId,
      token && sessionId(token),
    ),
  );
};
export async function removeSession(ctx) {
  await createSecurityService(ctx).endSession(ctx.actorId, ctx.params.id);
  ctx.live?.closeSessions([ctx.params.id]);
  return ok({ id: ctx.params.id });
}

export async function deactivate(ctx) {
  const ended = await createSecurityService(ctx).deactivate(
    ctx.actorId,
    ctx.body.password,
  );
  ctx.live?.closeSessions(ended);
  return withCookies(ok({ ok: true }), sessionCookie(null, ctx));
}
export async function askDeletion(ctx) {
  const { ticket, deleteAt } = await createSecurityService(ctx).askDeletion(
    ctx.actorId,
    ctx.body.password,
  );
  return withCookies(ok({ deleteAt }, 202), ticketCookie(ticket, ctx));
}
export async function confirmDeletion(ctx) {
  const { ended, deleteAt } = await createSecurityService(ctx).confirmDeletion(
    ctx.actorId,
    ticketToken(ctx),
  );
  ctx.live?.closeSessions(ended);
  return withCookies(
    ok({ deleteAt }),
    sessionCookie(null, ctx),
    ticketCookie(null, ctx),
  );
}
