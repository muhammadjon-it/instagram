import { withTransaction } from "../db/transaction.js";
import { appError, forbidden, invalid, notFound } from "../utils/errors.js";
import { lockAccount } from "./accountState.js";
import { readContent, readTarget } from "./adminContent.js";
import { passAdminships } from "./group.js";
import { erase } from "./message.js";
import { notify } from "./notify.js";
import { endSessions } from "./sessions.js";

const ACTIONS = ["DISMISS", "HIDE", "RESTORE"];
const REASONS = ["SPAM", "NUDITY", "HATE", "VIOLENCE", "FALSE_INFO", "OTHER"];
const MODELS = { POST: "post", COMMENT: "comment" };
// Нашри нотайёр ё ҳазфшударо пинҳон кардан маъно надорад.
const HIDEABLE = {
  POST: ["PUBLISHED", "ARCHIVED"],
  COMMENT: ["VISIBLE", "PENDING"],
};

export function createAdminDecisions({ db, now }) {
  const nameOf = async (tx, id) =>
    (
      await tx.account.findUniqueOrThrow({
        where: { id },
        select: { username: true },
      })
    ).username;
  const log = async (tx, adminId, person, data) =>
    tx.adminAction.create({
      data: {
        adminId,
        adminName: await nameOf(tx, adminId),
        accountId: person?.id ?? null,
        accountName: person?.username ?? "",
        createdAt: now(),
        ...data,
      },
    });
  // Аз ду admin танҳо якумаш сатрҳоро мегирад, дуюм 0 мебинад (043-AC12).
  async function resolve(tx, { kind, targetId }) {
    const { count } = await tx.report.updateMany({
      where: { kind, targetId, resolvedAt: null },
      data: { resolvedAt: now() },
    });
    if (!count) throw appError(409, "REPORT_RESOLVED");
  }

  async function hide(tx, { kind, targetId }) {
    if (kind === "MESSAGE") {
      const message = await tx.message.findUnique({
        where: { id: targetId },
        include: { media: true },
      });
      if (!message || message.unsentAt) return {};
      await erase(tx, message, now());
      return { chat: message.conversationId, messageId: targetId };
    }
    const model = tx[MODELS[kind]];
    const row = await model.findUnique({ where: { id: targetId } });
    if (!row) throw notFound();
    const { count } = await model.updateMany({
      where: {
        id: targetId,
        state: { in: HIDEABLE[kind], equals: row.state },
      },
      data: { state: "HIDDEN", pinnedAt: null },
    });
    if (!count) throw appError(409, "CONFLICT");
    return { before: row.state };
  }

  // Ҳолати пешина аз қайди охирини журнал гирифта мешавад: бойгонӣ ба бойгонӣ бармегардад.
  async function restore(tx, { kind, targetId }) {
    if (kind === "MESSAGE") throw invalid("action");
    const last = await tx.adminAction.findFirst({
      where: { kind: "HIDE", targetKind: kind, targetId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });
    const { count } = await tx[MODELS[kind]].updateMany({
      where: { id: targetId, state: "HIDDEN" },
      data: { state: last?.before ?? HIDEABLE[kind][0] },
    });
    if (!count) throw appError(409, "CONFLICT");
    await tx.notification.updateMany({
      where: {
        kind: "CONTENT_REMOVED",
        targetKey: { startsWith: `${kind}:${targetId}:` },
      },
      data: { active: false },
    });
  }

  return {
    async decide(adminId, params, { action, reason }) {
      const target = readTarget(params);
      if (!ACTIONS.includes(action)) throw invalid("action");
      if (action === "HIDE" && !REASONS.includes(reason))
        throw invalid("reason");
      return withTransaction(db, async (tx) => {
        const person = (await readContent(tx, [target]))(target)?.author;
        let result = {};
        if (action === "RESTORE") await restore(tx, target);
        else {
          await resolve(tx, target);
          if (action === "HIDE") {
            result = await hide(tx, target);
            if (person)
              await notify(tx, person.id, {
                kind: "CONTENT_REMOVED",
                // Ба муаллиф номи admin намеравад.
                actorId: person.id,
                toSelf: true,
                targetKey: `${target.kind}:${target.targetId}:${reason}`,
              });
          }
        }
        await log(tx, adminId, person, {
          kind: action,
          targetKind: target.kind,
          targetId: target.targetId,
          reason: action === "HIDE" ? reason : null,
          before: result.before ?? null,
        });
        return result;
      });
    },

    // report: { kind, targetId } — шикояте, ки аз он ҳисоб баста шуд, низ ҳалшуда мешавад.
    async ban(adminId, id, { reason, report }) {
      if (!REASONS.includes(reason)) throw invalid("reason");
      const target = report ? readTarget(report) : null;
      return withTransaction(db, async (tx) => {
        const row = await lockAccount(tx, id);
        if (!row) throw notFound();
        if (id === adminId || row.role === "ADMIN") throw forbidden();
        if (!["ACTIVE", "DEACTIVATED"].includes(row.state))
          throw appError(409, "CONFLICT");
        if (target) {
          const owner = (await readContent(tx, [target]))(target)?.author;
          if (owner?.id !== id) throw invalid("report");
          await resolve(tx, target);
        }
        await tx.account.update({ where: { id }, data: { state: "BANNED" } });
        await tx.authTicket.deleteMany({ where: { accountId: id } });
        await log(tx, adminId, row, {
          kind: "BAN",
          reason,
          targetKind: target?.kind ?? null,
          targetId: target?.targetId ?? null,
        });
        return {
          groups: await passAdminships(tx, id),
          ended: await endSessions(tx, id),
        };
      });
    },

    async unban(adminId, id) {
      await withTransaction(db, async (tx) => {
        const row = await lockAccount(tx, id);
        if (row?.state !== "BANNED") throw appError(409, "CONFLICT");
        await tx.account.update({ where: { id }, data: { state: "ACTIVE" } });
        await log(tx, adminId, row, { kind: "UNBAN" });
      });
    },
  };
}
