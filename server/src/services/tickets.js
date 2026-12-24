import crypto from "node:crypto";
import { appError } from "../utils/errors.js";

export const TICKET_MS = 10 * 60_000;

const hash = (token) => crypto.createHash("sha256").update(token).digest("hex");
export const newToken = () => crypto.randomBytes(32).toString("base64url");

// Чипта: иҷозат барои як амал, на сессия (ADR-0034). requireAuth онро намешиносад.
export function createTickets({ now }) {
  const find = async (db, purpose, token, accountId) => {
    if (!token) return null;
    const row = await db.authTicket.findUnique({
      where: { tokenHash: hash(token) },
    });
    return row?.purpose === purpose &&
      row.expiresAt > now() &&
      (!accountId || row.accountId === accountId)
      ? row
      : null;
  };
  return {
    find,
    // Агар ҳамин браузер аллакай чиптаи ҳамин амалро дошта бошад, токен мемонад:
    // рамзи Email-и фиристодашуда бо он кор мекунад.
    async open(db, { purpose, accountId, payload = {}, token }) {
      const mine = await find(db, purpose, token, accountId);
      const own = mine ? token : newToken();
      const data = {
        purpose,
        accountId,
        payload,
        expiresAt: new Date(now().getTime() + TICKET_MS),
      };
      await db.authTicket.upsert({
        where: { tokenHash: hash(own) },
        create: { tokenHash: hash(own), ...data },
        update: data,
      });
      return own;
    },
    async require(db, purpose, token, accountId) {
      const row = await find(db, purpose, token, accountId);
      if (!row) throw appError(401, "TICKET_EXPIRED");
      return row;
    },
    // Танҳо як дархост чиптаро истифода мебарад, дигараш хато мегирад.
    async use(tx, row) {
      const { count } = await tx.authTicket.deleteMany({
        where: { tokenHash: row.tokenHash, expiresAt: { gt: now() } },
      });
      if (!count) throw appError(401, "TICKET_EXPIRED");
    },
  };
}
