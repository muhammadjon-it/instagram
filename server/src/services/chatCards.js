import { withTransaction } from "../db/transaction.js";
import { appError, forbidden, invalid } from "../utils/errors.js";
import { readRequired } from "./caption.js";
import { readChat } from "./chatRows.js";
import {
  addEvent,
  canSee,
  openChat,
  openMessage,
  tellOthers,
  toSender,
  touch,
} from "./message.js";
import { notify } from "./notify.js";

export const MAX_PINS = 3;
const MAX_QUESTION = 200;
const MAX_OPTION = 100;
const MAX_TITLE = 100;
const MAX_PLACE = 100;
const HOUR = 60 * 60_000;
const YEAR = 366 * 24 * HOUR;
const BATCH = 100;
const CHOICES = ["GOING", "MAYBE", "NO"];

// Пурсиш: савол бо 2–10 ҷавоби гуногун (R-172).
export function readPoll(input) {
  if (typeof input !== "object") throw invalid("poll");
  const question = readRequired(input.question, "question", MAX_QUESTION);
  const { options, multiple = false } = input;
  if (!Array.isArray(options) || options.length < 2 || options.length > 10)
    throw invalid("options");
  if (typeof multiple !== "boolean") throw invalid("multiple");
  const texts = options.map((text) =>
    readRequired(text, "options", MAX_OPTION),
  );
  if (new Set(texts).size !== texts.length)
    throw invalid("options", "DUPLICATE");
  return { question, options: texts, multiple, closed: false };
}

// Чорабинӣ бо ном, вақти UTC ва ҷой (R-176). Огоҳинома 1 соат пеш, агар он вақт ҳанӯз наомада бошад.
export function readPlan(input, now) {
  if (typeof input !== "object") throw invalid("plan");
  const title = readRequired(input.title, "title", MAX_TITLE);
  const place = input.place
    ? readRequired(input.place, "place", MAX_PLACE)
    : null;
  const { startsAt } = input;
  const time = typeof startsAt === "string" ? new Date(startsAt) : null;
  if (!time || Number.isNaN(time.getTime()) || !startsAt.endsWith("Z"))
    throw invalid("startsAt");
  if (time <= now) throw invalid("startsAt", "TOO_SOON");
  if (time - now > YEAR) throw invalid("startsAt", "TOO_LATE");
  const remindAt = new Date(time.getTime() - HOUR);
  return {
    plan: { title, place, startsAt: time.toISOString(), canceled: false },
    remindAt: remindAt > now ? remindAt : null,
  };
}

const people = (rows) =>
  rows.map((row) => toSender(row.accountId, row.account));
export const toPoll = ({ poll, pollVotes }, viewerId) =>
  poll && {
    ...poll,
    options: poll.options.map((text, index) => {
      const votes = pollVotes.filter((row) => row.option === index);
      return {
        text,
        voters: people(votes),
        mine: votes.some((row) => row.accountId === viewerId),
      };
    }),
  };
export const toPlan = ({ plan, planAnswers }, viewerId) =>
  plan && {
    ...plan,
    answers: Object.fromEntries(
      CHOICES.map((choice) => [
        choice,
        people(planAnswers.filter((row) => row.choice === choice)),
      ]),
    ),
    mine: planAnswers.find((row) => row.accountId === viewerId)?.choice ?? null,
  };

// Амал ба паёми кушодаи чате, ки дар он навиштан мумкин аст.
const act = (db, id, viewerId, work, { ownerOnly = false } = {}) =>
  withTransaction(db, async (tx) => {
    const { chat, message } = await openMessage(tx, id, viewerId);
    await openChat(tx, chat.id, viewerId);
    // Дар канал танҳо соҳиб маҳкам мекунад (R-177).
    if (ownerOnly && chat.isChannel && chat.adminId !== viewerId)
      throw forbidden();
    const result = await work(tx, message, chat);
    await touch(tx, id);
    return result;
  });

// Тағйири ҷавоб ҷавоби пештараро иваз мекунад, рӯйхати холӣ онро мегирад.
export const vote = (db, id, viewerId, options) =>
  act(db, id, viewerId, async (tx, { poll }) => {
    if (!poll) throw forbidden();
    if (poll.closed) throw appError(409, "POLL_CLOSED");
    if (
      !Array.isArray(options) ||
      new Set(options).size !== options.length ||
      !options.every(
        (one) => Number.isInteger(one) && one >= 0 && one < poll.options.length,
      ) ||
      (!poll.multiple && options.length > 1)
    )
      throw invalid("options");
    await tx.pollVote.deleteMany({
      where: { messageId: id, accountId: viewerId },
    });
    await tx.pollVote.createMany({
      data: options.map((option) => ({
        messageId: id,
        accountId: viewerId,
        option,
      })),
    });
  });

export const close = (db, id, viewerId) =>
  act(db, id, viewerId, async (tx, { poll, senderId }) => {
    if (!poll || senderId !== viewerId) throw forbidden();
    await tx.message.update({
      where: { id },
      data: { poll: { ...poll, closed: true } },
    });
  });

const isOver = (plan, now) => plan.canceled || new Date(plan.startsAt) <= now;

// choice null: ҷавобро бозпас гирифтан.
export const answer = (db, id, viewerId, choice, now = new Date()) =>
  act(db, id, viewerId, async (tx, { plan }) => {
    if (!plan) throw forbidden();
    if (isOver(plan, now)) throw appError(409, "PLAN_CANCELED");
    if (choice !== null && !CHOICES.includes(choice)) throw invalid("choice");
    const key = { messageId: id, accountId: viewerId };
    if (choice === null) await tx.planAnswer.deleteMany({ where: key });
    else
      await tx.planAnswer.upsert({
        where: { messageId_accountId: key },
        create: { ...key, choice },
        update: { choice },
      });
  });

// Бекор кардан: сатри хурд дар чат ва огоҳинома ба ҳама. ID-и сатр ё null, агар аллакай бекор бошад.
export const cancel = (
  db,
  id,
  viewerId,
  { now = new Date(), watching = () => false } = {},
) =>
  act(db, id, viewerId, async (tx, { plan, senderId }, chat) => {
    if (!plan || senderId !== viewerId) throw forbidden();
    if (plan.canceled) return null;
    if (isOver(plan, now)) throw appError(409, "PLAN_CANCELED");
    await tx.message.update({
      where: { id },
      data: { plan: { ...plan, canceled: true }, remindAt: null },
    });
    const row = await addEvent(tx, {
      conversationId: chat.id,
      senderId: viewerId,
      event: { kind: "planCanceled", title: plan.title },
      at: now,
    });
    await tellOthers(tx, chat, { senderId: viewerId, at: now, watching });
    return row.id;
  });

// То 3 паём барои ҳамаи иштирокчиён (R-173). openMessage чатро қулф мекунад, пас чорум намегузарад.
export const pin = (db, id, viewerId, on, now = new Date()) =>
  act(
    db,
    id,
    viewerId,
    async (tx, message, chat) => {
      if (on && !message.pinnedAt) {
        if (message.vanish) throw forbidden();
        const pinned = await tx.message.count({
          where: { conversationId: chat.id, pinnedAt: { not: null } },
        });
        if (pinned >= MAX_PINS) throw appError(409, "MESSAGE_PIN_LIMIT");
      }
      await tx.message.update({
        where: { id },
        data: { pinnedAt: on ? (message.pinnedAt ?? now) : null },
      });
    },
    { ownerOnly: true },
  );

// 1 соат пеш: касоне, ки «Меоям» ё «Шояд» гуфтаанд ва ҳанӯз дар чатанд (R-176).
export async function sendPlanReminders(db, now = new Date()) {
  const due = await db.message.findMany({
    where: { remindAt: { lte: now } },
    orderBy: { remindAt: "asc" },
    take: BATCH,
    select: { id: true, conversationId: true, senderId: true, seq: true },
  });
  for (const { id, conversationId, senderId, seq } of due)
    await withTransaction(db, async (tx) => {
      const { count } = await tx.message.updateMany({
        where: { id, remindAt: { lte: now } },
        data: { remindAt: null },
      });
      if (!count) return;
      const { plan } = await tx.message.findUnique({ where: { id } });
      // Сервер хомӯш буд ва чорабинӣ аллакай сар шуд.
      if (!plan || isOver(plan, now)) return;
      const answers = await tx.planAnswer.findMany({
        where: { messageId: id, choice: { in: ["GOING", "MAYBE"] } },
      });
      for (const { accountId } of answers) {
        const chat = await readChat(tx, accountId, conversationId);
        if (
          !chat ||
          chat.leftSeq !== null ||
          chat.blocked ||
          chat.blockedByOther ||
          !canSee(chat, seq)
        )
          continue;
        await notify(tx, accountId, {
          kind: "CHAT_EVENT",
          actorId: senderId,
          targetKey: `${conversationId}:${id}`,
          toSelf: true,
        });
      }
    });
}
