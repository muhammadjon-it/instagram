import { withTransaction } from "../db/transaction.js";
import { appError, forbidden, invalid } from "../utils/errors.js";
import { readText } from "./caption.js";
import { closeChannels } from "./channel.js";
import { lockChat, readChat } from "./chatRows.js";
import { addEvent } from "./message.js";
import { notBlocked } from "./relations.js";

export const MAX_MEMBERS = 10;
const MIN_OTHERS = 2;
const MAX_TITLE = 100;

const readTitle = (value) =>
  value === undefined || value === null
    ? null
    : (readText(value, "title", MAX_TITLE)?.replace(/\s+/g, " ").trim() ??
      null);

function readIds(value, viewerId, min) {
  if (
    !Array.isArray(value) ||
    !value.every((id) => typeof id === "string" && id && id !== viewerId) ||
    new Set(value).size !== value.length
  )
    throw invalid("accountIds");
  if (value.length < min) throw invalid("accountIds", "MIN");
  if (value.length >= MAX_MEMBERS) throw appError(409, "GROUP_FULL");
  return value;
}

// Ҳисоби хомӯш ё Block-дор илова намешавад, ва сабаб гуфта намешавад (014-AC3).
async function requireInvitable(tx, viewerId, ids) {
  const count = await tx.account.count({
    where: { id: { in: ids }, ...notBlocked(viewerId) },
  });
  if (count !== ids.length) throw forbidden();
}

const maxSeq = async (tx, conversationId) =>
  (
    await tx.message.aggregate({
      where: { conversationId },
      _max: { seq: true },
    })
  )._max.seq ?? 0;

// Admin рафт: қадимтарин иштирокчии фаъол ҷойи ӯро мегирад (014-AC4).
// Агар ҳама ҳисобҳо хомӯш бошанд, қадимтаринашон, то гурӯҳ бе admin намонад.
async function passAdmin(tx, conversationId, leavingId) {
  const rows = await tx.conversationParticipant.findMany({
    where: { conversationId, leftSeq: null, accountId: { not: leavingId } },
    orderBy: [{ joinedAt: "asc" }, { accountId: "asc" }],
    select: {
      accountId: true,
      account: { select: { state: true, role: true } },
    },
  });
  const next = rows.find((row) => row.account.state === "ACTIVE") ?? rows[0];
  await tx.conversation.update({
    where: { id: conversationId },
    data: { adminId: next?.accountId ?? null },
  });
}

// Ҳисоб хомӯш ё ба интизории ҳазф гузошта шуд: дар ҳамаи гурӯҳҳояш admin дигар мешавад.
export async function passAdminships(tx, accountId) {
  const groups = await tx.conversation.findMany({
    where: { adminId: accountId, isChannel: false },
    orderBy: { id: "asc" },
    select: { id: true },
  });
  for (const { id } of groups) {
    await lockChat(tx, id);
    const others = await tx.conversationParticipant.count({
      where: {
        conversationId: id,
        leftSeq: null,
        accountId: { not: accountId },
        account: { state: "ACTIVE" },
      },
    });
    if (others) await passAdmin(tx, id, accountId);
  }
  return groups.map(({ id }) => id);
}

// Ҳазфи ниҳоии ҳисоб: ҷойи ӯ дар гурӯҳҳо озод мешавад, паёмҳояш мемонанд.
export async function leaveAllGroups(tx, accountId) {
  await closeChannels(tx, accountId);
  await passAdminships(tx, accountId);
  const rows = await tx.conversationParticipant.findMany({
    where: { accountId, leftSeq: null, conversation: { isGroup: true } },
    orderBy: { conversationId: "asc" },
    select: { conversationId: true },
  });
  for (const { conversationId } of rows) {
    await lockChat(tx, conversationId);
    await tx.conversationParticipant.update({
      where: { conversationId_accountId: { conversationId, accountId } },
      data: { leftSeq: await maxSeq(tx, conversationId) },
    });
  }
}

// Ҳар тағйири гурӯҳ зери қулфи чат меравад, пас ҳадди 10 нафар ҳангоми ду дархости ҳамзамон ҳам риоя мешавад.
// Ҳар амал ID-и сатри хурди чатро медиҳад: онро chatEvents ба ҳама мефиристад.
export function createGroupService(db, { now = () => new Date() } = {}) {
  async function openGroup(tx, id, viewerId, change = false) {
    await lockChat(tx, id);
    const chat = await readChat(tx, viewerId, id);
    if (!chat?.isGroup || chat.leftSeq !== null) throw forbidden();
    // Дар канал ном ва аксро танҳо соҳиб иваз мекунад, узвият дар channel.js аст.
    if (chat.isChannel && (chat.adminId !== viewerId || !change))
      throw forbidden();
    return chat;
  }
  async function requireAdmin(tx, id, viewerId) {
    const chat = await openGroup(tx, id, viewerId);
    if (chat.adminId !== viewerId) throw forbidden();
    return chat;
  }
  const tell = async (tx, conversationId, senderId, event) =>
    addEvent(tx, { conversationId, senderId, event, at: now() });

  return {
    async create(viewerId, input) {
      const ids = readIds(input.accountIds, viewerId, MIN_OTHERS);
      const title = readTitle(input.title);
      return withTransaction(db, async (tx) => {
        await requireInvitable(tx, viewerId, ids);
        const { id } = await tx.conversation.create({
          data: { isGroup: true, title, adminId: viewerId },
        });
        const start = now().getTime();
        await tx.conversationParticipant.createMany({
          data: [viewerId, ...ids].map((accountId, index) => ({
            conversationId: id,
            accountId,
            // Тартиби интихоб: аз рӯйи он admin-и нав муайян мешавад.
            joinedAt: new Date(start + index),
            ...(accountId === viewerId
              ? { acceptedAt: now() }
              : { addedById: viewerId }),
          })),
        });
        const event = await tell(tx, id, viewerId, { kind: "created" });
        return { id, eventId: event.id };
      });
    },
    async update(id, viewerId, input) {
      return withTransaction(db, async (tx) => {
        const chat = await openGroup(tx, id, viewerId, true);
        if (chat.pending) throw appError(409, "REQUEST_PENDING");
        const events = [];
        if (input.title !== undefined) {
          const title = readTitle(input.title);
          if (!title && chat.isChannel) throw invalid("title", "REQUIRED");
          if (title !== chat.title) {
            await tx.conversation.update({ where: { id }, data: { title } });
            events.push({ kind: "renamed", title });
          }
        }
        if (input.avatarMediaId !== undefined) {
          const { avatarMediaId } = input;
          if (avatarMediaId !== null) {
            if (typeof avatarMediaId !== "string")
              throw invalid("avatarMediaId");
            const media = await tx.media.findUnique({
              where: { id: avatarMediaId },
            });
            if (media?.ownerId !== viewerId) throw forbidden();
            if (media.kind !== "avatar") throw invalid("avatarMediaId");
            if (media.state !== "PUBLISHED")
              throw appError(409, "MEDIA_NOT_READY");
          }
          if (avatarMediaId !== chat.avatarMediaId) {
            await tx.conversation.update({
              where: { id },
              data: { avatarMediaId },
            });
            events.push({ kind: "photo" });
          }
        }
        const eventIds = [];
        for (const event of events)
          eventIds.push((await tell(tx, id, viewerId, event)).id);
        return { id, eventIds };
      });
    },
    async add(id, viewerId, accountIds) {
      const ids = readIds(accountIds, viewerId, 1);
      return withTransaction(db, async (tx) => {
        await requireAdmin(tx, id, viewerId);
        await requireInvitable(tx, viewerId, ids);
        const rows = await tx.conversationParticipant.findMany({
          where: { conversationId: id },
          select: { accountId: true, leftSeq: true },
        });
        const active = rows.filter((row) => row.leftSeq === null);
        if (active.some((row) => ids.includes(row.accountId)))
          throw appError(409, "CONFLICT");
        if (active.length + ids.length > MAX_MEMBERS)
          throw appError(409, "GROUP_FULL");
        // Иштирокчии нав ё баргашта таърихи пеш аз дохилшавиро намебинад.
        const seq = await maxSeq(tx, id);
        const start = now().getTime();
        for (const [index, accountId] of ids.entries()) {
          const data = {
            joinedAt: new Date(start + index),
            acceptedAt: null,
            addedById: viewerId,
            leftSeq: null,
            clearedSeq: seq,
            seenSeq: seq,
            deliveredSeq: seq,
            pinnedAt: null,
            archivedAt: null,
          };
          await tx.conversationParticipant.upsert({
            where: {
              conversationId_accountId: { conversationId: id, accountId },
            },
            create: { conversationId: id, accountId, ...data },
            update: data,
          });
        }
        const event = await tell(tx, id, viewerId, {
          kind: "added",
          targetIds: ids,
        });
        return { id, eventId: event.id };
      });
    },
    async remove(id, viewerId, accountId) {
      if (accountId === viewerId) throw invalid("accountId");
      return withTransaction(db, async (tx) => {
        await requireAdmin(tx, id, viewerId);
        const row = await tx.conversationParticipant.findUnique({
          where: {
            conversationId_accountId: { conversationId: id, accountId },
          },
        });
        if (!row || row.leftSeq !== null) throw forbidden();
        const event = await tell(tx, id, viewerId, {
          kind: "removed",
          targetIds: [accountId],
        });
        // Худи ҳамин сатрро ҳанӯз мебинад, баъдинаро не.
        await tx.conversationParticipant.update({
          where: {
            conversationId_accountId: { conversationId: id, accountId },
          },
          data: { leftSeq: event.seq },
        });
        return { id, eventId: event.id };
      });
    },
    async leave(id, viewerId) {
      return withTransaction(db, async (tx) => {
        const chat = await openGroup(tx, id, viewerId);
        const event = await tell(tx, id, viewerId, { kind: "left" });
        await tx.conversationParticipant.update({
          where: {
            conversationId_accountId: {
              conversationId: id,
              accountId: viewerId,
            },
          },
          data: { leftSeq: event.seq },
        });
        if (chat.adminId === viewerId) await passAdmin(tx, id, viewerId);
        return { id, eventId: event.id };
      });
    },
  };
}
