import { withTransaction } from "../db/transaction.js";
import { AppError, forbidden, invalid } from "../utils/errors.js";
import { createMessageService, openChat, readBody } from "./message.js";
import { endAds } from "./ads.js";
import { publishDue } from "./publishPlan.js";
import { sendSaveReminders } from "./save.js";
import { sendPlanReminders } from "./chatCards.js";
import { sendReminders } from "./storyReminder.js";
import { sweepVanished } from "./vanish.js";

export const MIN_DELAY = 60_000;
export const MAX_DELAY = 29 * 24 * 60 * 60_000;
// Вақти роҳи дархост, то «баъди 1 дақиқа» рад нашавад.
const SLACK = 5000;
const EVERY = 5000;
const BATCH = 50;

const toScheduled = ({ id, conversationId, body, sendAt, state }) => ({
  id,
  conversationId,
  body,
  sendAt,
  state,
});

// Паёми ба вақт мондашуда (R-105, R-131). То ирсол танҳо фиристанда онро мебинад.
export function createScheduledService(
  db,
  { now = () => new Date(), watching = () => false } = {},
) {
  // Вақт бо UTC меояд, минтақаро браузер ҳисоб мекунад (013-AC9).
  function readTime(value) {
    const time = typeof value === "string" ? new Date(value) : null;
    if (!time || Number.isNaN(time.getTime()) || !value.endsWith("Z"))
      throw invalid("sendAt");
    const delay = time - now();
    if (delay < MIN_DELAY - SLACK) throw invalid("sendAt", "TOO_SOON");
    if (delay > MAX_DELAY) throw invalid("sendAt", "TOO_LATE");
    return time;
  }
  async function lockOwn(tx, id, senderId) {
    await tx.$queryRaw`SELECT "id" FROM "ScheduledMessage" WHERE "id" = ${id} FOR UPDATE`;
    const row = await tx.scheduledMessage.findUnique({ where: { id } });
    if (row?.senderId !== senderId) throw forbidden();
    return row;
  }
  // Паём ва нест кардани сатр дар як транзаксия: ё ҳарду, ё ҳеҷ кадом (013-AC8).
  async function dispatch(tx, row) {
    const sent = await createMessageService(tx, { now, watching }).send({
      conversationId: row.conversationId,
      senderId: row.senderId,
      clientMessageId: `scheduled:${row.id}`,
      body: row.body,
    });
    await tx.scheduledMessage.delete({ where: { id: row.id } });
    return sent;
  }

  return {
    async list(conversationId, senderId) {
      return (
        await db.scheduledMessage.findMany({
          where: { conversationId, senderId },
          orderBy: [{ sendAt: "asc" }, { id: "asc" }],
        })
      ).map(toScheduled);
    },
    async create(conversationId, senderId, input) {
      const body = readBody(input.body);
      const sendAt = readTime(input.sendAt);
      await openChat(db, conversationId, senderId);
      return toScheduled(
        await db.scheduledMessage.create({
          data: { conversationId, senderId, body, sendAt },
        }),
      );
    },
    async update(id, senderId, input) {
      const data = {
        ...(input.body !== undefined && { body: readBody(input.body) }),
        ...(input.sendAt !== undefined && { sendAt: readTime(input.sendAt) }),
      };
      if (!Object.keys(data).length) throw invalid("body");
      return withTransaction(db, async (tx) => {
        const row = await lockOwn(tx, id, senderId);
        // Паёми Failed танҳо бо вақти нав боз ба интизорӣ меравад.
        if (row.state === "FAILED" && !data.sendAt) throw invalid("sendAt");
        return toScheduled(
          await tx.scheduledMessage.update({
            where: { id },
            data: { ...data, state: "WAITING" },
          }),
        );
      });
    },
    async remove(id, senderId) {
      return withTransaction(db, async (tx) => {
        const row = await lockOwn(tx, id, senderId);
        await tx.scheduledMessage.delete({ where: { id } });
        return toScheduled(row);
      });
    },
    sendNow: (id, senderId) =>
      withTransaction(db, async (tx) =>
        dispatch(tx, await lockOwn(tx, id, senderId)),
      ),
    due: () =>
      db.scheduledMessage.findMany({
        where: { state: "WAITING", sendAt: { lte: now() } },
        orderBy: [{ sendAt: "asc" }, { id: "asc" }],
        take: BATCH,
        select: { id: true, conversationId: true, senderId: true },
      }),
    // null: сатрро каси дигар гирифт ё фиристанда вақташро иваз кард.
    async sendDue(id) {
      try {
        return await withTransaction(db, async (tx) => {
          const locked =
            await tx.$queryRaw`SELECT "id" FROM "ScheduledMessage" WHERE "id" = ${id} FOR UPDATE SKIP LOCKED`;
          if (!locked.length) return null;
          const row = await tx.scheduledMessage.findUnique({
            where: { id },
            include: { sender: { select: { state: true, role: true } } },
          });
          if (row?.state !== "WAITING" || row.sendAt > now()) return null;
          if (row.sender.state !== "ACTIVE") throw forbidden();
          return dispatch(tx, row);
        });
      } catch (error) {
        // Хатои сервер ё база: дафъаи баъдӣ аз нав кӯшиш мешавад.
        if (!(error instanceof AppError) || error.statusCode >= 500)
          throw error;
        // Block, ҳисоби дастнорас ё баромадан аз гурӯҳ: сабаб гуфта намешавад (013-AC10).
        const { count } = await db.scheduledMessage.updateMany({
          where: { id, state: "WAITING" },
          data: { state: "FAILED" },
        });
        return count ? { failed: true } : null;
      }
    },
  };
}

// Ҳар 5 сония паёмҳо ва нашрҳои (R-143) вақташ расидаро мефиристад. Паёми замони хомӯшии сервер баъди сар шудан меравад (R-131).
export function createScheduler({
  db,
  live,
  storage,
  chatEvents,
  now,
  logger,
  everyMs = EVERY,
}) {
  const service = createScheduledService(db, {
    now,
    watching: (accountId, id) => live.isWatching(accountId, id),
  });
  let timer;
  let running = null;
  const log = (error) =>
    logger.error("scheduled.failed", {
      errorName: error.name,
      errorCode: error.code,
    });
  async function work() {
    await publishDue(db, now?.()).catch(log);
    await sendReminders(db, now?.()).catch(log);
    await sendSaveReminders(db, now?.()).catch(log);
    await sendPlanReminders(db, now?.()).catch(log);
    await endAds(db, now?.()).catch(log);
    const { ids = [], keys = [] } =
      (await sweepVanished(db, {
        now: now?.(),
        watching: (accountId, id) => live.isWatching(accountId, id),
      }).catch(log)) ?? {};
    for (const id of ids) await chatEvents.message(id, "message:changed");
    for (const key of keys) await storage?.remove(key).catch(log);
    for (const { id, conversationId, senderId } of await service.due()) {
      const result = await service.sendDue(id).catch(log);
      if (!result) continue;
      if (result.id && !result.duplicate) await chatEvents.message(result.id);
      live.emit(senderId, "scheduled", { conversationId });
    }
  }
  const run = () => {
    running ??= work()
      .catch(log)
      .finally(() => {
        running = null;
      });
    return running;
  };
  return {
    run,
    start() {
      run();
      timer = setInterval(run, everyMs);
      timer.unref();
    },
    async close() {
      clearInterval(timer);
      await running;
    },
  };
}
