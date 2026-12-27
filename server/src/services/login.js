import { loginMail, maskEmail } from "../mail/templates.js";
import { AppError, appError, invalid, tooMany } from "../utils/errors.js";
import { toAccount } from "./account.js";
import { createAccountList } from "./accountList.js";
import { canEnter, lockAccount } from "./accountState.js";
import { createChallengeService } from "./challenges.js";
import { readLogin } from "./loginName.js";
import { hashPassword, verifyPassword } from "./password.js";
import { createSecretBox } from "./secretBox.js";
import { createSession, endSession } from "./sessions.js";
import { createThrottle } from "./throttle.js";
import { createTickets } from "./tickets.js";
import { matchTotp } from "./totp.js";
import { spendBackupCode } from "./twoFactor.js";

const PURPOSE = "TWO_FACTOR";
const CODE_ERRORS = new Set([
  "CODE_INVALID",
  "CODE_EXPIRED",
  "CODE_ATTEMPTS_EXCEEDED",
]);

// Барои номи вуҷуднадошта низ парол ҳисоб мешавад, то вақти ҷавоб номро фош накунад.
const nobody = hashPassword("nobody");

// Вуруд: парол, баъд (агар фаъол бошад) қадами дуюм, баъд сессия.
// Натиҷа: { account, session, others } ё { next, ticket, ... }.
export function createLoginService(ctx) {
  const { db, now, address, headers } = ctx;
  const throttle = createThrottle({ db, now });
  const tickets = createTickets({ now });
  const challenges = createChallengeService(ctx);
  const accounts = createAccountList({ db, now, headers });
  const factorKey = (id) => `2fa:${id}`;

  // Қадами охирин: сессия, ё барои ҳисоби дар интизори ҳазф чиптаи барқарорсозӣ.
  async function enter(tx, row, { add, others }) {
    if (row.state === "DELETING")
      return {
        next: "RESTORE",
        deleteAt: row.deleteAt,
        ticket: await tickets.open(tx, {
          purpose: "RESTORE",
          accountId: row.id,
          payload: { add },
        }),
      };
    if (row.state === "DEACTIVATED")
      await tx.account.update({
        where: { id: row.id },
        data: { state: "ACTIVE" },
      });
    const session = await createSession(tx, {
      accountId: row.id,
      userAgent: headers["user-agent"],
      now: now(),
    });
    return { account: toAccount(row, row.id), session, others };
  }

  const openAccount = async (tx, id) => {
    const row = await lockAccount(tx, id);
    if (!canEnter(row, now())) throw appError(401, "TICKET_EXPIRED");
    return row;
  };

  // Сессияҳои ивазшуда танҳо баъди вуруди муваффақ баста мешаванд.
  async function finish(result, ended) {
    if (!result.session) return result;
    for (const token of ended) await endSession(db, token);
    return { ...result, ended };
  }

  const sendCode = (row, token, renew) =>
    challenges.issue({
      purpose: "LOGIN",
      token,
      own: true,
      email: row.email,
      payload: {},
      renew,
      mail: (code) => loginMail(row.profile?.language, code),
    });

  return {
    async login({ username, password, add, ticketToken }) {
      // Парол бе trim санҷида мешавад: сабти ном фосиларо қисми парол мешуморад.
      const missing = Object.entries({
        username: typeof username === "string" && username.trim(),
        password: typeof password === "string" && password,
      }).filter(([, value]) => !value);
      if (missing.length)
        throw appError(
          400,
          "VALIDATION_FAILED",
          Object.fromEntries(
            missing.map(([field]) => [field, { code: "REQUIRED" }]),
          ),
        );
      const { key, where } = readLogin(username);
      const blockedFor = await throttle.count(key, address);
      const found = await db.account.findMany({
        where,
        include: { profile: true, twoFactor: true },
      });
      // Номи корбар шояд аз рақамҳо иборат ва ба рақами каси дигар монанд бошад: парол соҳибро муайян мекунад.
      const known = found.filter(
        // Ҳисоби баста низ паролро месанҷад: сабабро танҳо соҳибаш мефаҳмад (043-AC10).
        (one) => canEnter(one, now()) || one.state === "BANNED",
      );
      let row = null;
      for (const one of known.length ? known : [null])
        if (
          (await verifyPassword(
            password,
            one?.passwordHash ?? (await nobody),
          )) &&
          one
        )
          row ??= one;
      if (!row)
        throw blockedFor
          ? tooMany("TOO_MANY_ATTEMPTS", blockedFor)
          : appError(401, "INVALID_CREDENTIALS");
      await throttle.reset(key, address);
      if (row.state === "BANNED") throw appError(403, "ACCOUNT_BANNED");
      const adding = add === true;
      const { others, ended } = await accounts.join(row.id, adding);
      if (row.twoFactor) await throttle.check(factorKey(row.id), address);
      const result = await db.$transaction(async (tx) => {
        const fresh = await openAccount(tx, row.id);
        // Парол дар ҳамин лаҳза иваз шуд.
        if (fresh.passwordHash !== row.passwordHash)
          throw appError(401, "INVALID_CREDENTIALS");
        if (!row.twoFactor) return enter(tx, fresh, { add: adding, others });
        return {
          next: PURPOSE,
          method: row.twoFactor.method,
          ticket: await tickets.open(tx, {
            purpose: PURPOSE,
            accountId: row.id,
            payload: { add: adding },
            token: ticketToken,
          }),
        };
      });
      if (result.next !== PURPOSE || result.method !== "EMAIL")
        return finish(result, ended);
      const { resendInSeconds } = await sendCode(row, result.ticket);
      return { ...result, emailHint: maskEmail(row.email), resendInSeconds };
    },

    async resend(token) {
      const { accountId } = await tickets.require(db, PURPOSE, token);
      await throttle.check(factorKey(accountId), address);
      const row = await db.account.findUnique({
        where: { id: accountId },
        include: { profile: true, twoFactor: true },
      });
      if (row.twoFactor?.method !== "EMAIL") throw invalid("method");
      const { resendInSeconds } = await sendCode(row, token, true);
      return { resendInSeconds };
    },

    async twoFactor({ token, code, backupCode }) {
      const ticket = await tickets.require(db, PURPOSE, token);
      const { accountId } = ticket;
      const byBackup = backupCode !== undefined;
      const value = byBackup ? backupCode : code;
      if (typeof value !== "string" || !value.trim())
        throw invalid(byBackup ? "backupCode" : "code", "REQUIRED");
      const factor = await db.twoFactor.findUnique({ where: { accountId } });
      if (!factor) throw appError(401, "TICKET_EXPIRED");
      const secret =
        !byBackup && factor.method === "TOTP"
          ? createSecretBox(ctx.totpKey)?.open(factor.secret, accountId)
          : undefined;
      if (!byBackup && factor.method === "TOTP" && !secret)
        throw appError(503, "TOTP_UNAVAILABLE");
      const add = ticket.payload.add === true;
      const { others, ended } = await accounts.join(accountId, add);

      const done = async (tx) => {
        const row = await openAccount(tx, accountId);
        await tickets.use(tx, ticket);
        return enter(tx, row, { add, others });
      };
      const check = async () => {
        if (byBackup)
          return db.$transaction(
            async (tx) => {
              await spendBackupCode(tx, accountId, value, now());
              return done(tx);
            },
            { timeout: 20_000 },
          );
        if (factor.method === "EMAIL")
          return challenges.confirm({
            purpose: "LOGIN",
            token,
            code: value.trim(),
            onSuccess: done,
          });
        const step = matchTotp(secret, value.trim(), now());
        if (step === null) throw appError(400, "CODE_INVALID");
        return db.$transaction(async (tx) => {
          // Рамзи истифодашуда ва рамзҳои пеш аз он дигар қабул намешаванд.
          const { count } = await tx.twoFactor.updateMany({
            where: { accountId, lastStep: { lt: step } },
            data: { lastStep: step },
          });
          if (!count) throw appError(400, "CODE_INVALID");
          return done(tx);
        });
      };

      // Кӯшиш пеш аз санҷиш шумурда мешавад, мисли парол.
      const key = factorKey(accountId);
      const blockedFor = await throttle.count(key, address);
      let result;
      try {
        result = await check();
      } catch (error) {
        if (
          !blockedFor ||
          !(error instanceof AppError && CODE_ERRORS.has(error.code))
        )
          throw error;
        // Хатои панҷум: қадами дуюм тамом, парол аз нав лозим аст.
        await db.authTicket.deleteMany({
          where: { tokenHash: ticket.tokenHash },
        });
        throw tooMany("TOO_MANY_ATTEMPTS", blockedFor);
      }
      await throttle.reset(key, address);
      return finish(result, ended);
    },

    // Бекор кардани ҳазф: танҳо баъди вуруди пурра.
    async restore(token) {
      const ticket = await tickets.require(db, "RESTORE", token);
      const add = ticket.payload.add === true;
      const { others, ended } = await accounts.join(ticket.accountId, add);
      const result = await db.$transaction(async (tx) => {
        const row = await openAccount(tx, ticket.accountId);
        await tickets.use(tx, ticket);
        const data = { state: "ACTIVE", deleteAt: null };
        await tx.account.update({ where: { id: row.id }, data });
        return enter(tx, { ...row, ...data }, { add, others });
      });
      return finish(result, ended);
    },
  };
}
