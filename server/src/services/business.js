import { withTransaction } from "../db/transaction.js";
import { appError, invalid } from "../utils/errors.js";
import { acceptWaiting } from "./account.js";
import { emailError } from "./authRules.js";

const CATEGORIES = new Set(
  "CREATOR ARTIST MUSICIAN PHOTOGRAPHER EDUCATION SHOP CLOTHING BEAUTY RESTAURANT FOOD HEALTH SPORT TRAVEL TECHNOLOGY SERVICES NONPROFIT MEDIA OTHER".split(
    " ",
  ),
);
const MAX_ADDRESS = 200;
const CONTROL = /\p{Cc}/u;
const SHOW = { phone: "showPhone", email: "showEmail", address: "showAddress" };

const readers = {
  phone(text) {
    const number = text.replace(/[\s()-]/g, "");
    if (!/^\+?\d{7,15}$/.test(number)) throw invalid("phone");
    return number;
  },
  email(text) {
    const code = emailError(text);
    if (code) throw invalid("email", code);
    return text.toLowerCase();
  },
  address(text) {
    if (text.length > MAX_ADDRESS) throw invalid("address", "TOO_LONG");
    if (CONTROL.test(text) || !text.isWellFormed()) throw invalid("address");
    return text;
  },
};

// Танҳо майдонҳои фиристодашуда. current: он чи аллакай сабт аст.
function readInput(input, current = {}) {
  const data = {};
  if (input.category !== undefined) {
    if (!CATEGORIES.has(input.category)) throw invalid("category");
    data.category = input.category;
  }
  for (const [field, show] of Object.entries(SHOW)) {
    const value = input[field];
    if (value !== undefined) {
      if (value !== null && typeof value !== "string") throw invalid(field);
      const text = value?.trim();
      data[field] = text ? readers[field](text) : null;
    }
    if (input[show] !== undefined) {
      if (typeof input[show] !== "boolean") throw invalid(show);
      data[show] = input[show];
    }
    const next = { ...current, ...data };
    // Маълумоти холиро нишон додан мумкин нест.
    if (!next[field]) {
      if (input[show]) throw invalid(field, "REQUIRED");
      if (next[show]) data[show] = false;
    }
  }
  return data;
}

const toDto = ({ accountType, visibility }, row) => ({
  accountType,
  visibility,
  category: row?.category ?? null,
  phone: row?.phone ?? null,
  email: row?.email ?? null,
  address: row?.address ?? null,
  showPhone: row?.showPhone ?? false,
  showEmail: row?.showEmail ?? false,
  showAddress: row?.showAddress ?? false,
});

// Он чи ҳар бинанда дар профил мебинад: танҳо маълумоти иҷозатшуда (R-024).
export const publicBusiness = ({ accountType, business }) =>
  accountType === "BUSINESS" && business
    ? {
        category: business.category,
        ...Object.fromEntries(
          Object.entries(SHOW)
            .filter(([, show]) => business[show])
            .map(([field]) => [field, business[field]]),
        ),
      }
    : null;

export async function requireBusiness(db, accountId) {
  const count = await db.account.count({
    where: { id: accountId, accountType: "BUSINESS" },
  });
  if (!count) throw appError(403, "BUSINESS_ONLY");
}

export function createBusinessService(db) {
  // Қулф: Private ва Business ҳеҷ гоҳ якҷоя намешаванд (R-026).
  const locked = (accountId, work) =>
    withTransaction(db, async (tx) => {
      const [account] =
        await tx.$queryRaw`SELECT "accountType"::text AS "accountType", "visibility"::text AS "visibility"
        FROM "Account" WHERE "id" = ${accountId} FOR NO KEY UPDATE`;
      const row = await tx.business.findUnique({ where: { accountId } });
      return work(tx, account, row);
    });
  return {
    async get(accountId) {
      const account = await db.account.findUniqueOrThrow({
        where: { id: accountId },
        include: { business: true },
      });
      return toDto(account, account.business);
    },
    open: (accountId, input) =>
      locked(accountId, async (tx, account, before) => {
        if (account.accountType === "BUSINESS") throw appError(409, "CONFLICT");
        const data = readInput(input, before ?? {});
        if (!data.category) throw invalid("category", "REQUIRED");
        // Бе розигии ошкор ҳисоб Personal ва Private мемонад.
        const isPrivate = account.visibility === "PRIVATE";
        if (isPrivate && input.makePublic !== true)
          throw appError(409, "PUBLIC_REQUIRED");
        const row = await tx.business.upsert({
          where: { accountId },
          create: { accountId, ...data },
          update: data,
        });
        const saved = await tx.account.update({
          where: { id: accountId },
          data: {
            accountType: "BUSINESS",
            visibility: "PUBLIC",
            privateSince: null,
          },
        });
        if (isPrivate) await acceptWaiting(tx, accountId);
        return toDto(saved, row);
      }),
    edit: (accountId, input) =>
      locked(accountId, async (tx, account, before) => {
        if (account.accountType !== "BUSINESS")
          throw appError(403, "BUSINESS_ONLY");
        const data = readInput(input, before);
        if (!Object.keys(data).length) throw invalid("category", "REQUIRED");
        return toDto(
          account,
          await tx.business.update({ where: { accountId }, data }),
        );
      }),
    // Тамос мемонад, вале дигар дар профил нест: publicBusiness навъи ҳисобро месанҷад.
    close: (accountId) =>
      locked(accountId, async (tx, _account, row) =>
        toDto(
          await tx.account.update({
            where: { id: accountId },
            data: { accountType: "PERSONAL" },
          }),
          row,
        ),
      ),
  };
}
