import { createRecoveryService } from "../services/recovery.js";
import { sessionId } from "../services/sessions.js";
import {
  readCookie,
  recoveryCookie,
  sessionCookie,
  ticketCookie,
} from "../utils/cookies.js";
import { ok, withCookies } from "../utils/respond.js";

const recoveryToken = ({ headers }) => readCookie(headers, "ig_recovery");

const codeSent = ({ token, resendInSeconds }, ctx) =>
  withCookies(ok({ resendInSeconds }, 202), recoveryCookie(token, ctx));

export const startRecovery = async (ctx) =>
  codeSent(
    await createRecoveryService(ctx).start({
      login: ctx.body.login,
      language: ctx.body.language,
      token: recoveryToken(ctx),
    }),
    ctx,
  );

export const resendRecovery = async (ctx) =>
  codeSent(
    await createRecoveryService(ctx).resend({
      language: ctx.body.language,
      token: recoveryToken(ctx),
    }),
    ctx,
  );

export async function verifyRecovery(ctx) {
  const ticket = await createRecoveryService(ctx).verify({
    code: ctx.body.code,
    token: recoveryToken(ctx),
  });
  return withCookies(
    ok({ ok: true }),
    ticketCookie(ticket, ctx),
    recoveryCookie(null, ctx),
  );
}

export async function resetPassword(ctx) {
  const ended = await createRecoveryService(ctx).setPassword({
    password: ctx.body.password,
    ticketToken: readCookie(ctx.headers, "ig_ticket"),
  });
  ctx.live?.closeSessions(ended);
  const own = readCookie(ctx.headers, "ig_session");
  return withCookies(
    ok({ ok: true }),
    ticketCookie(null, ctx),
    // Сессияи ин браузер низ аз ҳамон ҳисоб буд.
    ...(own && ended.includes(sessionId(own))
      ? [sessionCookie(null, ctx)]
      : []),
  );
}
