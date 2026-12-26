import { createAccountService } from "../services/account.js";
import { createAccountList } from "../services/accountList.js";
import { createLoginService } from "../services/login.js";
import { countUnread } from "../services/notification.js";
import { countUnreadChats } from "../services/chatRows.js";
import { createSignupService } from "../services/signup.js";
import {
  accountsCookie,
  readAccounts,
  readCookie,
  sessionCookie,
  signupCookie,
  themeCookie,
  ticketCookie,
} from "../utils/cookies.js";
import { ok, withCookies } from "../utils/respond.js";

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

// add: ҳисоби ҷорӣ дар рӯйхати ҳамин браузер мемонад (R-032).
export async function verifyCode(ctx) {
  const add = ctx.body.add === true;
  let list;
  const { account, session } = await createSignupService(ctx).verify({
    token: signupToken(ctx.headers),
    code: ctx.body.code,
    language: ctx.body.language,
    userAgent: ctx.headers["user-agent"],
    checkRoom: add
      ? async () => {
          list = await createAccountList(ctx).join(null, true);
        }
      : undefined,
  });
  return withCookies(
    ok({ account }, 201),
    sessionCookie(session, ctx),
    signupCookie(null, ctx),
    ...(list ? [accountsCookie(list.others, ctx)] : []),
    themeCookie(account.theme, ctx),
  );
}

const ticketToken = (headers) => readCookie(headers, "ig_ticket");

// Ҷавоби ҳар қадами вуруд: сессия, ё чиптаи қадами баъдӣ (ADR-0034).
function entered(result, ctx) {
  const { ticket, session, account, others, ended = [], ...next } = result;
  if (!session) return withCookies(ok(next, 202), ticketCookie(ticket, ctx));
  ended.forEach((token) => ctx.live?.closeSession(token));
  return withCookies(
    ok({ account }),
    sessionCookie(session, ctx),
    accountsCookie(others, ctx),
    themeCookie(account.theme, ctx),
    ticketCookie(null, ctx),
  );
}

export const login = async (ctx) =>
  entered(
    await createLoginService(ctx).login({
      username: ctx.body.username,
      password: ctx.body.password,
      add: ctx.body.add,
      ticketToken: ticketToken(ctx.headers),
    }),
    ctx,
  );

export const twoFactor = async (ctx) =>
  entered(
    await createLoginService(ctx).twoFactor({
      token: ticketToken(ctx.headers),
      code: ctx.body.code,
      backupCode: ctx.body.backupCode,
    }),
    ctx,
  );
export const resendTwoFactor = async (ctx) =>
  ok(await createLoginService(ctx).resend(ticketToken(ctx.headers)), 202);

export const restore = async (ctx) =>
  entered(await createLoginService(ctx).restore(ticketToken(ctx.headers)), ctx);

export const getAccounts = async (ctx) =>
  ok(await createAccountList(ctx).list(ctx.actorId));

export async function switchAccount(ctx) {
  const { session, account, others } = await createAccountList(ctx).switchTo(
    ctx.body.accountId,
  );
  return withCookies(
    ok({ account }),
    sessionCookie(session, ctx),
    accountsCookie(others, ctx),
    themeCookie(account.theme, ctx),
  );
}

// next: ACCOUNT — дар ин браузер ҳисоби дигар кушода монд.
export async function logout(ctx) {
  const { ended, session, account, others } = await createAccountList(
    ctx,
  ).leave(ctx.body.all === true);
  ended.forEach((token) => ctx.live?.closeSession(token));
  return withCookies(
    ok({ ok: true, ...(session && { next: "ACCOUNT", account }) }),
    sessionCookie(session, ctx),
    accountsCookie(others, ctx),
    ...(session ? [themeCookie(account.theme, ctx)] : []),
  );
}

// Cookie-ро низ нав мекунад, то муҳлати 1 сол аз фаъолияти охирин ҳисоб шавад.
export async function me(ctx) {
  const account = await createAccountService(ctx.db).read(
    ctx.actorId,
    ctx.actorId,
  );
  const [notifications, messages] = await Promise.all([
    countUnread(ctx.db, ctx.actorId),
    countUnreadChats(ctx.db, ctx.actorId),
  ]);
  const unread = { notifications, messages };
  return withCookies(
    ok({ account, unread }),
    sessionCookie(sessionToken(ctx.headers), ctx),
    accountsCookie(readAccounts(ctx.headers), ctx),
    themeCookie(account.theme, ctx),
  );
}
