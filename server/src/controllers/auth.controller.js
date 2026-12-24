import { createAccountService } from "../services/account.js";
import { createLoginService } from "../services/login.js";
import { endSession } from "../services/sessions.js";
import { createSignupService } from "../services/signup.js";
import { readCookie, sessionCookie, signupCookie } from "../utils/cookies.js";
import { ok } from "../utils/respond.js";

const withCookies = (result, ...cookies) => ({
  ...result,
  headers: { "set-cookie": cookies },
});
const sessionToken = (headers) => readCookie(headers, "ig_session");
const signupToken = (headers) => readCookie(headers, "ig_signup");

const codeSent = ({ token, ...body }, ctx) =>
  withCookies(ok(body, 202), signupCookie(token, ctx));

export const signup = async (ctx) =>
  codeSent(
    await createSignupService(ctx).start(ctx.body, signupToken(ctx.headers)),
    ctx,
  );

export const resendCode = async (ctx) =>
  codeSent(
    await createSignupService(ctx).resend(
      signupToken(ctx.headers),
      ctx.body.language,
    ),
    ctx,
  );

export async function verifyCode(ctx) {
  const { account, session } = await createSignupService(ctx).verify({
    token: signupToken(ctx.headers),
    code: ctx.body.code,
    language: ctx.body.language,
    userAgent: ctx.headers["user-agent"],
  });
  return withCookies(
    ok({ account }, 201),
    sessionCookie(session, ctx),
    signupCookie(null, ctx),
  );
}

export async function login(ctx) {
  const { account, session } = await createLoginService(ctx).login({
    username: ctx.body.username,
    password: ctx.body.password,
    address: ctx.address,
    userAgent: ctx.headers["user-agent"],
    oldToken: sessionToken(ctx.headers),
  });
  ctx.live?.closeSession(sessionToken(ctx.headers));
  return withCookies(ok({ account }), sessionCookie(session, ctx));
}

export async function logout(ctx) {
  await endSession(ctx.db, sessionToken(ctx.headers));
  ctx.live?.closeSession(sessionToken(ctx.headers));
  return withCookies(ok({ ok: true }), sessionCookie(null, ctx));
}

// Cookie-ро низ нав мекунад, то муҳлати 1 сол аз фаъолияти охирин ҳисоб шавад.
export async function me(ctx) {
  const account = await createAccountService(ctx.db).read(
    ctx.actorId,
    ctx.actorId,
  );
  return withCookies(
    ok({ account }),
    sessionCookie(sessionToken(ctx.headers), ctx),
  );
}
