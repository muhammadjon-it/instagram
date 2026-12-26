import crypto from "node:crypto";
import { maskEmail, setupMail } from "../mail/templates.js";
import { appError, invalid } from "../utils/errors.js";
import { lockAccount } from "./accountState.js";
import { createChallengeService } from "./challenges.js";
import { hashPassword, verifyPassword } from "./password.js";
import { createSecretBox } from "./secretBox.js";
import { createTickets } from "./tickets.js";
import { matchTotp, newSecret, toBase32, totpUri } from "./totp.js";

const PURPOSE = "SETUP";
const CODES = 8;

async function newBackupCodes() {
  const codes = new Set();
  while (codes.size < CODES)
    codes.add(String(crypto.randomInt(100_000_000)).padStart(8, "0"));
  const list = [...codes];
  return { codes: list, hashes: await Promise.all(list.map(hashPassword)) };
}

const replaceCodes = async (tx, accountId, hashes) => {
  await tx.backupCode.deleteMany({ where: { accountId } });
  await tx.backupCode.createMany({
    data: hashes.map((codeHash) => ({ accountId, codeHash })),
  });
};

// Як рамзи эҳтиётӣ як бор кор мекунад, ҳатто агар ду дархост ҳамзамон оянд.
export async function spendBackupCode(tx, accountId, value, now) {
  const code = value.replace(/[\s-]/g, "");
  if (/^\d{8}$/.test(code))
    for (const row of await tx.backupCode.findMany({
      where: { accountId, usedAt: null },
    }))
      if (await verifyPassword(code, row.codeHash)) {
        const { count } = await tx.backupCode.updateMany({
          where: { id: row.id, usedAt: null },
          data: { usedAt: now },
        });
        if (count) return;
        break;
      }
  throw appError(400, "CODE_INVALID");
}

// Фаъол, иваз ва хомӯш кардани қадами дуюм. Паролро security.js пеш аз ин месанҷад.
export function createTwoFactorService(ctx) {
  const { db, now } = ctx;
  const tickets = createTickets({ now });
  const challenges = createChallengeService(ctx);
  const box = createSecretBox(ctx.totpKey);

  return {
    async status(accountId) {
      const [factor, backupCodesLeft] = await Promise.all([
        db.twoFactor.findUnique({ where: { accountId } }),
        db.backupCode.count({ where: { accountId, usedAt: null } }),
      ]);
      return {
        twoFactor: factor ? { method: factor.method, backupCodesLeft } : null,
        totpAvailable: Boolean(box),
      };
    },

    // Усули нав дар чипта интизор мешавад, усули пешина то тасдиқ кор мекунад.
    async start(account, method, token) {
      if (!["EMAIL", "TOTP"].includes(method)) throw invalid("method");
      if (method === "TOTP" && !box) throw appError(503, "TOTP_UNAVAILABLE");
      if (method === "EMAIL" && !account.emailVerified)
        throw appError(409, "EMAIL_UNVERIFIED");
      const secret = method === "TOTP" ? newSecret() : null;
      const ticket = await tickets.open(db, {
        purpose: PURPOSE,
        accountId: account.id,
        payload: {
          method,
          ...(secret && { secret: box.seal(secret, account.id) }),
        },
        token,
      });
      if (secret)
        return {
          ticket,
          secret: toBase32(secret),
          uri: totpUri(secret, account.username),
        };
      const { resendInSeconds } = await challenges.issue({
        purpose: PURPOSE,
        token: ticket,
        own: true,
        email: account.email,
        payload: {},
        mail: (code) => setupMail(account.profile?.language, code),
      });
      return {
        ticket,
        emailHint: maskEmail(account.email),
        resendInSeconds,
      };
    },

    async resend(accountId, token) {
      const ticket = await tickets.require(db, PURPOSE, token, accountId);
      if (ticket.payload.method !== "EMAIL") throw invalid("method");
      const account = await db.account.findUnique({
        where: { id: accountId },
        include: { profile: true },
      });
      const { resendInSeconds } = await challenges.issue({
        purpose: PURPOSE,
        token,
        own: true,
        renew: true,
        email: account.email,
        payload: {},
        mail: (code) => setupMail(account.profile?.language, code),
      });
      return { resendInSeconds };
    },

    async confirm(accountId, token, code) {
      const ticket = await tickets.require(db, PURPOSE, token, accountId);
      if (typeof code !== "string" || !code.trim())
        throw invalid("code", "REQUIRED");
      const { method, secret = null } = ticket.payload;
      const { codes, hashes } = await newBackupCodes();
      const save = async (tx, lastStep = 0) => {
        await lockAccount(tx, accountId);
        await tickets.use(tx, ticket);
        const data = { method, secret, lastStep };
        await tx.twoFactor.upsert({
          where: { accountId },
          create: { accountId, ...data },
          update: data,
        });
        await replaceCodes(tx, accountId, hashes);
        // Вуруди нотамом бо усули пешина дигар лозим нест.
        await tx.authTicket.deleteMany({
          where: { accountId, purpose: "TWO_FACTOR" },
        });
      };
      if (method === "EMAIL")
        await challenges.confirm({
          purpose: PURPOSE,
          token,
          code: code.trim(),
          onSuccess: (tx) => save(tx),
        });
      else {
        const bytes = box?.open(secret, accountId);
        if (!bytes) throw appError(503, "TOTP_UNAVAILABLE");
        const step = matchTotp(bytes, code.trim(), now());
        if (step === null) throw appError(400, "CODE_INVALID");
        await db.$transaction((tx) => save(tx, step));
      }
      return { backupCodes: codes };
    },

    async disable(accountId) {
      const where = { accountId };
      await db.$transaction([
        db.twoFactor.deleteMany({ where }),
        db.backupCode.deleteMany({ where }),
        db.authTicket.deleteMany({
          where: { accountId, purpose: { in: [PURPOSE, "TWO_FACTOR"] } },
        }),
      ]);
    },

    async renewCodes(accountId) {
      const { codes, hashes } = await newBackupCodes();
      await db.$transaction(async (tx) => {
        await lockAccount(tx, accountId);
        const where = { accountId };
        if (!(await tx.twoFactor.findUnique({ where })))
          throw appError(409, "CONFLICT");
        await replaceCodes(tx, accountId, hashes);
      });
      return { backupCodes: codes };
    },
  };
}
