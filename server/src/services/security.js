import { appError, invalid, notFound, tooMany } from "../utils/errors.js";
import { deletionDate, lockAccount } from "./accountState.js";
import { passwordError } from "./authRules.js";
import { readDevice } from "./device.js";
import { passAdminships } from "./group.js";
import { hashPassword, verifyPassword } from "./password.js";
import { endSessions, SESSION_DAYS } from "./sessions.js";
import { createThrottle } from "./throttle.js";
import { createTickets } from "./tickets.js";

// Амалҳои амниятии худи соҳиб. accountId ҳамеша аз сессия меояд.
export function createSecurityService(ctx) {
  const { db, now, address } = ctx;
  const throttle = createThrottle({ db, now });
  const tickets = createTickets({ now });

  // Ҳамаи амалҳои паролдори Settings як ҳисоби хато доранд, ҷудо аз манъи вуруд (AC9).
  async function requirePassword(accountId, password) {
    if (typeof password !== "string" || !password)
      throw invalid("password", "REQUIRED");
    const key = `confirm:${accountId}`;
    const blockedFor = await throttle.count(key, address);
    const row = await db.account.findUniqueOrThrow({
      where: { id: accountId },
      include: { profile: true },
    });
    if (!(await verifyPassword(password, row.passwordHash)))
      throw blockedFor
        ? tooMany("TOO_MANY_ATTEMPTS", blockedFor)
        : appError(403, "PASSWORD_WRONG");
    await throttle.reset(key, address);
    return row;
  }

  // Ҳисобро пинҳон мекунад ва ҳамаи дастгоҳҳоро мебарорад. Маълумот дар ҷояш мемонад.
  // Гурӯҳҳое, ки admin-ашон ӯ буд, фавран admin-и нав мегиранд (R-111).
  const hide = async (accountId, data, ticket) => {
    const { ended, groups } = await db.$transaction(async (tx) => {
      const row = await lockAccount(tx, accountId);
      if (row?.state !== "ACTIVE") throw appError(409, "CONFLICT");
      if (ticket) await tickets.use(tx, ticket);
      await tx.account.update({ where: { id: accountId }, data });
      await tx.authTicket.deleteMany({ where: { accountId } });
      return {
        groups: await passAdminships(tx, accountId),
        ended: await endSessions(tx, accountId),
      };
    });
    for (const id of groups) ctx.chatEvents?.everyone(id);
    return ended;
  };

  return {
    requirePassword,

    async changePassword(accountId, { password, newPassword, logoutAll }) {
      if (logoutAll !== undefined && typeof logoutAll !== "boolean")
        throw invalid("logoutAll");
      const row = await requirePassword(accountId, password);
      const problem = passwordError(newPassword, row.username);
      if (problem) throw invalid("newPassword", problem);
      const passwordHash = await hashPassword(newPassword);
      return db.$transaction(async (tx) => {
        const fresh = await lockAccount(tx, accountId);
        if (fresh.passwordHash !== row.passwordHash)
          throw appError(409, "CONFLICT");
        await tx.account.update({
          where: { id: accountId },
          data: { passwordHash },
        });
        // Вуруди нотамом бо пароли пешина давом дода намешавад.
        await tx.authTicket.deleteMany({ where: { accountId } });
        return logoutAll ? endSessions(tx, accountId) : [];
      });
    },

    async sessions(accountId, currentId) {
      const rows = await db.session.findMany({
        where: {
          accountId,
          lastSeenAt: {
            gt: new Date(now().getTime() - SESSION_DAYS * 86_400_000),
          },
        },
        orderBy: [{ lastSeenAt: "desc" }, { createdAt: "desc" }],
      });
      const items = rows.map((row) => ({
        id: row.tokenHash,
        ...readDevice(row.userAgent),
        createdAt: row.createdAt,
        lastSeenAt: row.lastSeenAt,
        current: row.tokenHash === currentId,
      }));
      // Дастгоҳи ҷорӣ аввал меистад.
      return {
        sessions: [
          ...items.filter((item) => item.current),
          ...items.filter((item) => !item.current),
        ],
      };
    },

    async endSession(accountId, id) {
      const { count } = await db.session.deleteMany({
        where: { tokenHash: id, accountId },
      });
      if (!count) throw notFound();
    },

    async deactivate(accountId, password) {
      await requirePassword(accountId, password);
      return hide(accountId, { state: "DEACTIVATED" });
    },

    // Қадами аввал чизеро иваз намекунад, танҳо сана ва чипта медиҳад.
    async askDeletion(accountId, password) {
      await requirePassword(accountId, password);
      const ticket = await tickets.open(db, { purpose: "DELETE", accountId });
      return { ticket, deleteAt: deletionDate(now()) };
    },

    async confirmDeletion(accountId, token) {
      const ticket = await tickets.require(db, "DELETE", token, accountId);
      const deleteAt = deletionDate(now());
      const ended = await hide(
        accountId,
        { state: "DELETING", deleteAt },
        ticket,
      );
      return { ended, deleteAt };
    },
  };
}
