import { withTransaction } from "../db/transaction.js";
import { appError, forbidden, invalid } from "../utils/errors.js";
import { visibleAccount } from "./accountState.js";
import { readRequired, readText } from "./caption.js";
import { createConversationService } from "./conversation.js";
import { audienceRule } from "./note.js";
import { requireList } from "./peopleLists.js";
import { keysOf, mediaKeys } from "./postFiles.js";
import { DAY_MS, toMedia } from "./publication.js";
import { notBlocked } from "./relations.js";

export const MAX_INSTANT_CAPTION = 100;
const AUDIENCES = ["FRIENDS", "CLOSE_FRIENDS", "LIST"];
const LIMIT = 100;
const PAGE = 24;
// Соҳиб нусхаро 1 сол дорад (013-AC21).
export const KEEP_INSTANT_MS = 365 * DAY_MS;

// Instant-и кушоданашаванда: қабулкунанда, надида, то 24 соат, ва ҳуқуқ ҳоло ҳам ҳаст (013-AC17, 013-AC19).
const openable = (viewerId, now) => ({
  expiresAt: { gt: now },
  recipients: { some: { accountId: viewerId, openedAt: null } },
  ...audienceRule(viewerId),
});

// Кӣ мегирад: дӯстони ҳарду тараф обуна ё Close Friends, ҳамеша бе Block.
async function readRecipients(tx, ownerId, audience, listId) {
  const rows = await tx.account.findMany({
    where: {
      id: { not: ownerId },
      ...notBlocked(ownerId),
      ...(audience === "FRIENDS"
        ? {
            followers: { some: { followerId: ownerId, status: "ACCEPTED" } },
            following: { some: { followingId: ownerId, status: "ACCEPTED" } },
          }
        : {}),
    },
    select: { id: true },
  });
  if (audience === "FRIENDS") return rows.map((row) => row.id);
  const chosen = new Set(
    listId
      ? (await tx.peopleListMember.findMany({ where: { listId } })).map(
          (row) => row.accountId,
        )
      : (await tx.closeFriend.findMany({ where: { ownerId } })).map(
          (row) => row.friendId,
        ),
  );
  return rows.map((row) => row.id).filter((id) => chosen.has(id));
}

export function createInstantService(db, { now = () => new Date() } = {}) {
  const requireOwn = async (tx, id, ownerId) => {
    const row = await tx.instant.findUnique({ where: { id } });
    if (row?.accountId !== ownerId) throw forbidden();
    return row;
  };
  return {
    // Матн то кушодан дода намешавад.
    async list(viewerId) {
      const rows = await db.instant.findMany({
        where: openable(viewerId, now()),
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        take: LIMIT,
        include: { account: { include: { profile: true } } },
      });
      return {
        instants: rows.map(({ id, createdAt, account }) => ({
          id,
          createdAt,
          author: {
            id: account.id,
            username: account.username,
            displayName: account.profile?.displayName ?? null,
            avatarMediaId: account.profile?.avatarMediaId ?? null,
          },
        })),
      };
    },
    async create(accountId, input) {
      const { mediaId, audience } = input;
      if (typeof mediaId !== "string" || !mediaId) throw invalid("mediaId");
      if (!AUDIENCES.includes(audience)) throw invalid("audience");
      const caption =
        input.caption === undefined || input.caption === null
          ? null
          : (readText(input.caption, "caption", MAX_INSTANT_CAPTION)?.trim() ??
            null);
      return withTransaction(db, async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "Media" WHERE "id" = ${mediaId} FOR UPDATE`;
        const media = await tx.media.findUnique({
          where: { id: mediaId },
          include: { instant: { select: { id: true } } },
        });
        if (media?.ownerId !== accountId) throw forbidden();
        if (media.kind !== "instant") throw invalid("mediaId", "WRONG_KIND");
        if (media.state !== "PUBLISHED") throw appError(409, "MEDIA_NOT_READY");
        if (media.instant) throw appError(409, "CONFLICT");
        const listId =
          audience === "LIST"
            ? await requireList(tx, accountId, input.listId)
            : null;
        const recipients = await readRecipients(
          tx,
          accountId,
          audience,
          listId,
        );
        if (!recipients.length) throw appError(409, "NO_RECIPIENTS");
        const createdAt = now();
        const { id } = await tx.instant.create({
          data: {
            accountId,
            mediaId,
            caption,
            audience,
            listId,
            createdAt,
            expiresAt: new Date(createdAt.getTime() + DAY_MS),
            recipients: {
              createMany: {
                data: recipients.map((friendId) => ({ accountId: friendId })),
              },
            },
          },
        });
        return { id, recipients };
      });
    },
    // Пеш аз қайд: ҳуқуқ ва файл. Худи қайд дар markOpened аст.
    async openable(id, viewerId) {
      const row = await db.instant.findFirst({
        where: { AND: [{ id }, openable(viewerId, now())] },
        include: { media: true },
      });
      if (!row) throw forbidden();
      return {
        caption: row.caption,
        file: {
          objectKey: row.media.displayKey ?? row.media.objectKey,
          mimeType: row.media.displayMimeType ?? row.media.mimeType,
        },
      };
    },
    // Ду кушодани ҳамзамон: танҳо яктоаш сатрро иваз мекунад.
    async markOpened(id, viewerId) {
      const { count } = await db.instantRecipient.updateMany({
        where: { instantId: id, accountId: viewerId, openedAt: null },
        data: { openedAt: now() },
      });
      if (!count) throw forbidden();
    },
    // Undo (013-AC18): аз касоне, ки ҳанӯз надидаанд. Дар Archive-и соҳиб мемонад.
    async undo(id, ownerId) {
      return withTransaction(db, async (tx) => {
        await requireOwn(tx, id, ownerId);
        const rows = await tx.instantRecipient.findMany({
          where: { instantId: id, openedAt: null },
          select: { accountId: true },
        });
        const { count } = await tx.instantRecipient.deleteMany({
          where: { instantId: id, openedAt: null },
        });
        return { recipients: rows.map((row) => row.accountId), undone: count };
      });
    },
    // Ҷавоб паёми оддии Direct аст (013-AC20). Танҳо касе, ки Instant-ро дид.
    async reply(id, senderId, { body, clientMessageId }, messages) {
      const text = readRequired(body, "body", 1000);
      const row = await db.instant.findFirst({
        where: {
          id,
          account: visibleAccount,
          recipients: {
            some: { accountId: senderId, openedAt: { not: null } },
          },
        },
        select: { accountId: true },
      });
      if (!row) throw forbidden();
      const conversation = await createConversationService(db).open(
        senderId,
        row.accountId,
      );
      return messages.send({
        conversationId: conversation.id,
        senderId,
        clientMessageId,
        body: text,
      });
    },
    async archive(ownerId, cursor) {
      if (cursor && !/^[a-z0-9]{1,40}$/.test(cursor)) throw invalid("cursor");
      const last =
        cursor &&
        (await db.instant.findFirst({
          where: { id: cursor, accountId: ownerId },
        }));
      if (cursor && !last) throw invalid("cursor");
      const rows = await db.instant.findMany({
        where: {
          accountId: ownerId,
          createdAt: { gt: new Date(now().getTime() - KEEP_INSTANT_MS) },
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        ...(last && { cursor: { id: last.id }, skip: 1 }),
        take: PAGE + 1,
        include: { media: true, recipients: { select: { openedAt: true } } },
      });
      const shown = rows.slice(0, PAGE);
      return {
        instants: shown.map((row) => ({
          id: row.id,
          media: toMedia(row.media),
          caption: row.caption,
          audience: row.audience,
          createdAt: row.createdAt,
          expiresAt: row.expiresAt,
          sentTo: row.recipients.length,
          openedBy: row.recipients.filter((item) => item.openedAt).length,
        })),
        nextCursor: rows.length > PAGE ? shown.at(-1).id : null,
      };
    },
    // Калидҳои файлро медиҳад: файл танҳо баъди commit нест мешавад.
    async remove(id, ownerId) {
      return withTransaction(db, async (tx) => {
        const row = await requireOwn(tx, id, ownerId);
        const waiting = await tx.instantRecipient.findMany({
          where: { instantId: id, openedAt: null },
          select: { accountId: true },
        });
        const media = await tx.media.delete({
          where: { id: row.mediaId },
          select: mediaKeys,
        });
        return {
          keys: keysOf([media]),
          recipients: waiting.map((item) => item.accountId),
        };
      });
    },
  };
}

// Баъди 1 сол нусхаи соҳиб ҳам меравад. Даъват аз тозакунии ҳарсоата.
export async function removeOldInstants(db, now) {
  const rows = await db.media.findMany({
    where: {
      instant: { createdAt: { lte: new Date(now - KEEP_INSTANT_MS) } },
    },
    select: mediaKeys,
  });
  await db.media.deleteMany({
    where: { id: { in: rows.map((row) => row.id) } },
  });
  return keysOf(rows);
}
