import { withTransaction } from "../db/transaction.js";
import { appError, forbidden, invalid } from "../utils/errors.js";
import { readBody } from "./message.js";

const MAX_REPLIES = 20;
const select = { id: true, shortcut: true, body: true };

function readShortcut(value) {
  const text = typeof value === "string" ? value.trim().replace(/^\//, "") : "";
  if (!/^[\p{L}\p{N}_-]{1,20}$/u.test(text)) throw invalid("shortcut");
  return text.normalize("NFC").toLowerCase();
}

// Ҷавобҳои тайёри Business (R-175). Паёмро танҳо худи соҳиб мефиристад.
export function createReplyService(db) {
  const locked = (accountId, work) =>
    withTransaction(db, async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Account" WHERE "id" = ${accountId} FOR NO KEY UPDATE`;
      const { accountType } = await tx.account.findUniqueOrThrow({
        where: { id: accountId },
        select: { accountType: true },
      });
      if (accountType !== "BUSINESS") throw appError(403, "BUSINESS_ONLY");
      return work(tx);
    });
  async function requireFree(tx, accountId, shortcut, id) {
    const same = await tx.quickReply.count({
      where: { accountId, shortcut, ...(id && { NOT: { id } }) },
    });
    if (same) throw appError(409, "QUICK_REPLY_TAKEN");
  }
  const requireOwn = async (tx, id, accountId) => {
    const row = await tx.quickReply.findUnique({ where: { id } });
    if (row?.accountId !== accountId) throw forbidden();
  };
  return {
    list: (accountId) =>
      db.quickReply.findMany({
        where: { accountId, account: { accountType: "BUSINESS" } },
        orderBy: { shortcut: "asc" },
        select,
      }),
    add: (accountId, input) => {
      const data = {
        shortcut: readShortcut(input.shortcut),
        body: readBody(input.body),
      };
      return locked(accountId, async (tx) => {
        await requireFree(tx, accountId, data.shortcut);
        const count = await tx.quickReply.count({ where: { accountId } });
        if (count >= MAX_REPLIES) throw appError(409, "QUICK_REPLY_LIMIT");
        return tx.quickReply.create({ data: { accountId, ...data }, select });
      });
    },
    edit: (id, accountId, input) => {
      const data = {
        ...(input.shortcut !== undefined && {
          shortcut: readShortcut(input.shortcut),
        }),
        ...(input.body !== undefined && { body: readBody(input.body) }),
      };
      if (!Object.keys(data).length) throw invalid("body");
      return locked(accountId, async (tx) => {
        await requireOwn(tx, id, accountId);
        if (data.shortcut) await requireFree(tx, accountId, data.shortcut, id);
        return tx.quickReply.update({ where: { id }, data, select });
      });
    },
    remove: (id, accountId) =>
      withTransaction(db, async (tx) => {
        await requireOwn(tx, id, accountId);
        await tx.quickReply.delete({ where: { id } });
        return { id };
      }),
  };
}
