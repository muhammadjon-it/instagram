import crypto from "node:crypto";
import { lock } from "../db/lock.js";
import { AppError, appError, tooMany } from "../utils/errors.js";
import { newToken } from "./tickets.js";

const RESEND_MS = 60_000;
const CODE_MS = 10 * 60_000;
const KEEP_MS = 24 * 60 * 60_000;
const MAX_ATTEMPTS = 5;

const later = (now, ms) => new Date(now.getTime() + ms);
const hashToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");
// Калиди HMAC токени браузер аст, ки дар база нест. Бе он рамзи шашрақама аз ҳеш ёфта намешавад (ADR-0030).
const hashCode = (token, purpose, code) =>
  crypto.createHmac("sha256", token).update(`${purpose}:${code}`).digest("hex");

const isLive = (row, now) =>
  Boolean(row.codeHash) &&
  row.codeExpiresAt > now &&
  row.attempts < MAX_ATTEMPTS;

// Форма ё дархости дубораи як браузер. token дар cookie аст.
const findOpen = async (db, purpose, token) => {
  if (!token) return null;
  const row = await db.emailChallenge.findUnique({
    where: { tokenHash: hashToken(token) },
  });
  return row?.purpose === purpose && !row.usedAt ? row : null;
};

const answer = (row, token, now) => ({
  token,
  email: row.email,
  expiresAt: row.codeExpiresAt,
  resendInSeconds: Math.max(0, Math.ceil((row.nextCodeAt - now) / 1000)),
});

export function createChallengeService({ db, mailer, now, logger }) {
  // 60 сонияро пеш аз фиристодан банд мекунад, то ду дархости ҳамзамон ду паём нафиристанд.
  const reserve = ({ purpose, token, email, payload, renew, own }) =>
    db.$transaction(async (tx) => {
      await lock(tx, `code:${purpose}:${email}`);
      const at = now();
      const open = await findOpen(tx, purpose, token);
      const mine = open?.email === email ? open : null;
      if (mine && !renew && isLive(mine, at)) {
        const row = await tx.emailChallenge.update({
          where: { id: mine.id },
          data: { payload },
        });
        return { row, token, send: false };
      }
      const busy = await tx.emailChallenge.findFirst({
        // Рамзи истифодашуда вуруди навро боз намедорад.
        where: { purpose, email, usedAt: null, nextCodeAt: { gt: at } },
        orderBy: { nextCodeAt: "desc" },
      });
      if (busy)
        throw tooMany(
          "CODE_TOO_SOON",
          Math.ceil((busy.nextCodeAt - at) / 1000),
        );
      await tx.emailChallenge.deleteMany({
        where: {
          createdAt: { lt: later(at, -KEEP_MS) },
          id: { not: mine?.id },
        },
      });
      const nextCodeAt = later(at, RESEND_MS);
      if (mine)
        return {
          token,
          send: true,
          row: await tx.emailChallenge.update({
            where: { id: mine.id },
            data: { payload, nextCodeAt },
          }),
        };
      // Почтаи дигар сатри нав мегирад: муҳлати почтаи пешина бояд боқӣ монад.
      // Дар 005 токени чипта ва рамз якест (ADR-0034).
      const fresh = token && own ? token : newToken();
      return {
        token: fresh,
        send: true,
        row: await tx.emailChallenge.create({
          data: {
            purpose,
            tokenHash: hashToken(fresh),
            email,
            payload,
            nextCodeAt,
            createdAt: at,
          },
        }),
      };
    });

  // digits ва deliver: рамзи SMS кӯтоҳ аст ва бо роҳи дигар меравад (R-283).
  async function issue(input) {
    const { row, token, send } = await reserve(input);
    if (!send) return answer(row, token, now());
    const { digits = 6 } = input;
    const code = String(crypto.randomInt(10 ** digits)).padStart(digits, "0");
    const where = { id: row.id };
    try {
      // to: null — ҳисоб вуҷуд надорад, ҷавоб ҳамон аст, вале паём намеравад.
      if (input.deliver) await input.deliver(code);
      else if (input.to !== null)
        await mailer.send({ to: input.to ?? row.email, ...input.mail(code) });
    } catch (error) {
      const known = error instanceof AppError;
      if (!known)
        logger.error("mail.failed", {
          errorName: error.name,
          errorCode: error.code,
        });
      // Фиристодани ноком муҳлатро сар намекунад, рамзи пешина кор мекунад.
      await db.emailChallenge.updateMany({ where, data: { nextCodeAt: null } });
      throw known ? error : appError(503, "MAIL_UNAVAILABLE");
    }
    const sent = await db.emailChallenge.update({
      where,
      data: {
        codeHash: hashCode(token, row.purpose, code),
        codeExpiresAt: later(now(), CODE_MS),
        attempts: 0,
      },
    });
    return answer(sent, token, now());
  }

  return {
    issue,

    find: (purpose, token) => findOpen(db, purpose, token),

    // onSuccess дар ҳамон транзаксия иҷро мешавад: агар он хато диҳад, рамз истифоданашуда мемонад.
    async confirm({ purpose, token, code, onSuccess }) {
      const result = await db.$transaction(async (tx) => {
        await lock(tx, `challenge:${token}`);
        const row = await findOpen(tx, purpose, token);
        if (row?.codeHash && row.attempts >= MAX_ATTEMPTS)
          return { error: "CODE_ATTEMPTS_EXCEEDED" };
        if (!row || !isLive(row, now())) return { error: "CODE_EXPIRED" };
        const where = { id: row.id };
        const right =
          typeof code === "string" &&
          crypto.timingSafeEqual(
            Buffer.from(hashCode(token, purpose, code)),
            Buffer.from(row.codeHash),
          );
        if (!right) {
          // Бармегардонем, на партоем: вагарна ҳисоби кӯшиш бо транзаксия бекор мешавад.
          await tx.emailChallenge.update({
            where,
            data: { attempts: { increment: 1 } },
          });
          const last = row.attempts + 1 >= MAX_ATTEMPTS;
          return { error: last ? "CODE_ATTEMPTS_EXCEEDED" : "CODE_INVALID" };
        }
        const value = await onSuccess(tx, row);
        await tx.emailChallenge.update({
          where,
          data: { usedAt: now(), payload: {} },
        });
        return { value };
      });
      if (result.error) throw appError(400, result.error);
      return result.value;
    },
  };
}
