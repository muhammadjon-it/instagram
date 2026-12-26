import { withTransaction } from "../db/transaction.js";
import { appError, forbidden, invalid } from "../utils/errors.js";
import { visibleAccount } from "./accountState.js";
import { readRequired } from "./caption.js";
import { lockChat, readChat } from "./chatRows.js";
import { addEvent } from "./message.js";
import { listByName } from "./people.js";
import { notBlocked } from "./relations.js";

const MAX_CHANNELS = 10;
const MAX_TITLE = 100;

const lastSeq = async (tx, conversationId) =>
  (
    await tx.message.aggregate({
      where: { conversationId },
      _max: { seq: true },
    })
  )._max.seq ?? 0;

// Канал гурӯҳест, ки дар он танҳо соҳиб (adminId) менависад (R-177).
// minFollowers: танзими сервер CHANNEL_MIN_FOLLOWERS.
export function createChannelService(
  db,
  { now = () => new Date(), minFollowers = 0 } = {},
) {
  // Каналеро, ки соҳибаш хомӯш ё Block-дор аст, касе намебинад.
  const openTo = (viewerId) => ({
    isChannel: true,
    admin: {
      OR: [
        { id: viewerId },
        {
          AND: [
            notBlocked(viewerId),
            {
              OR: [
                { visibility: "PUBLIC" },
                {
                  followers: {
                    some: { followerId: viewerId, status: "ACCEPTED" },
                  },
                },
              ],
            },
          ],
        },
      ],
    },
  });
  const requireChannel = async (tx, id, viewerId) => {
    const row = await tx.conversation.findFirst({
      where: { AND: [{ id }, openTo(viewerId)] },
    });
    if (!row) throw forbidden();
    return row;
  };
  const dto = (viewerId) => (row) => ({
    id: row.id,
    title: row.title,
    avatarMediaId: row.avatarMediaId,
    ownerId: row.adminId,
    memberCount: row._count.participants,
    joined: row.participants.some(({ accountId }) => accountId === viewerId),
  });
  const shape = (viewerId) => ({
    participants: {
      where: { accountId: viewerId, leftSeq: null },
      select: { accountId: true },
    },
    _count: {
      select: {
        participants: { where: { leftSeq: null, account: visibleAccount } },
      },
    },
  });
  return {
    // Каналҳои як профил.
    async list(viewerId, ownerId) {
      if (typeof ownerId !== "string") throw invalid("accountId");
      const rows = await db.conversation.findMany({
        where: { AND: [{ adminId: ownerId }, openTo(viewerId)] },
        orderBy: { createdAt: "asc" },
        include: shape(viewerId),
      });
      return { channels: rows.map(dto(viewerId)) };
    },
    async create(ownerId, input) {
      const title = readRequired(input.title, "title", MAX_TITLE).replace(
        /\s+/g,
        " ",
      );
      return withTransaction(db, async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "Account" WHERE "id" = ${ownerId} FOR NO KEY UPDATE`;
        const { visibility } = await tx.account.findUniqueOrThrow({
          where: { id: ownerId },
          select: { visibility: true },
        });
        if (visibility !== "PUBLIC") throw appError(409, "CHANNEL_PUBLIC_ONLY");
        const followers = await tx.follow.count({
          where: {
            followingId: ownerId,
            status: "ACCEPTED",
            follower: visibleAccount,
          },
        });
        if (followers < minFollowers)
          throw appError(409, "CHANNEL_FOLLOWERS", {
            followers: { code: "MIN", limit: minFollowers },
          });
        const own = await tx.conversation.count({
          where: { adminId: ownerId, isChannel: true },
        });
        if (own >= MAX_CHANNELS) throw appError(409, "CHANNEL_LIMIT");
        const { id } = await tx.conversation.create({
          data: {
            isGroup: true,
            isChannel: true,
            title,
            adminId: ownerId,
            participants: {
              create: { accountId: ownerId, acceptedAt: now() },
            },
          },
        });
        const event = await addEvent(tx, {
          conversationId: id,
          senderId: ownerId,
          event: { kind: "channel", title },
          at: now(),
        });
        return { id, eventId: event.id };
      });
    },
    // Ҳар кас бе иҷозат дохил мешавад ва паёмҳои пештараро мехонад.
    async join(id, viewerId) {
      await withTransaction(db, async (tx) => {
        await lockChat(tx, id);
        await requireChannel(tx, id, viewerId);
        const seq = await lastSeq(tx, id);
        const data = {
          acceptedAt: now(),
          joinedAt: now(),
          leftSeq: null,
          seenSeq: seq,
          deliveredSeq: seq,
        };
        const key = { conversationId: id, accountId: viewerId };
        const before = await tx.conversationParticipant.findUnique({
          where: { conversationId_accountId: key },
        });
        if (before && before.leftSeq === null) return;
        await tx.conversationParticipant.upsert({
          where: { conversationId_accountId: key },
          create: { ...key, ...data },
          update: data,
        });
      });
      return { id };
    },
    // Соҳиб каналро мепӯшад, аъзо танҳо худаш мебарояд.
    async leave(id, viewerId) {
      return withTransaction(db, async (tx) => {
        await lockChat(tx, id);
        const chat = await readChat(tx, viewerId, id);
        if (!chat?.isChannel || chat.leftSeq !== null) throw forbidden();
        const isOwner = chat.adminId === viewerId;
        const leftSeq = await lastSeq(tx, id);
        await tx.conversationParticipant.updateMany({
          where: {
            conversationId: id,
            leftSeq: null,
            ...(!isOwner && { accountId: viewerId }),
          },
          data: { leftSeq },
        });
        if (isOwner)
          await tx.conversation.update({
            where: { id },
            data: { adminId: null },
          });
        return { id };
      });
    },
    // Рӯйхати аъзоёнро танҳо соҳиб мебинад.
    async members(id, viewerId, query) {
      const row = await requireChannel(db, id, viewerId);
      if (row.adminId !== viewerId) throw forbidden();
      return listByName(
        db,
        viewerId,
        { participations: { some: { conversationId: id, leftSeq: null } } },
        query,
      );
    },
    async remove(id, viewerId, accountId) {
      if (accountId === viewerId) throw invalid("accountId");
      return withTransaction(db, async (tx) => {
        await lockChat(tx, id);
        const row = await requireChannel(tx, id, viewerId);
        if (row.adminId !== viewerId) throw forbidden();
        await tx.conversationParticipant.updateMany({
          where: { conversationId: id, accountId, leftSeq: null },
          data: { leftSeq: await lastSeq(tx, id) },
        });
        return { id };
      });
    },
  };
}

// Block аз ҳар ду тараф узвиятро дар канали дигаре қатъ мекунад (R-177).
export async function dropFromChannels(tx, one, other) {
  for (const [ownerId, accountId] of [
    [one, other],
    [other, one],
  ]) {
    const rows = await tx.conversation.findMany({
      where: {
        adminId: ownerId,
        isChannel: true,
        participants: { some: { accountId, leftSeq: null } },
      },
      orderBy: { id: "asc" },
      select: { id: true },
    });
    for (const { id } of rows)
      await tx.conversationParticipant.updateMany({
        where: { conversationId: id, accountId },
        data: { leftSeq: await lastSeq(tx, id) },
      });
  }
}

// Ҳазфи ниҳоии ҳисоби соҳиб: каналҳояш пӯшида мешаванд.
export async function closeChannels(tx, ownerId) {
  const rows = await tx.conversation.findMany({
    where: { adminId: ownerId, isChannel: true },
    orderBy: { id: "asc" },
    select: { id: true },
  });
  for (const { id } of rows) {
    await lockChat(tx, id);
    await tx.conversationParticipant.updateMany({
      where: { conversationId: id, leftSeq: null },
      data: { leftSeq: await lastSeq(tx, id) },
    });
    await tx.conversation.update({ where: { id }, data: { adminId: null } });
  }
}
