import { Prisma } from "@prisma/client";
import { withTransaction } from "../db/transaction.js";
import { forbidden, invalid } from "../utils/errors.js";
import { isVisible } from "./accountState.js";
import { countUnreadChats, lockChat, readChat, readChats } from "./chatRows.js";
import {
  canVoice,
  contentOf,
  messageInclude,
  toMessages,
  toSender,
} from "./message.js";
import { withdrawMessages } from "./notify.js";
import { pairKey } from "./pairKey.js";
import { readPresence } from "./presence.js";
import { blocksBetween } from "./restriction.js";

const PAGE = 20;
const MESSAGES = 30;
const FILES = 24;
const CHANGES = 200;
const JUMP = 1000;
const FOLDERS = ["chats", "requests", "hidden"];

const readSeq = (value, field) => {
  if (value === undefined || value === "") return null;
  if (!/^\d{1,9}$/.test(value)) throw invalid(field);
  return Number(value);
};
const literal = (text) => text.replace(/[\\%_]/g, "\\$&");

// online: оё ҳисоб ҳоло пайвасти кушода дорад.
export function createConversationService(db, { online = () => false } = {}) {
  const visibleTo = (chat) => ({
    conversationId: chat.id,
    unsentAt: null,
    seq: { gt: chat.clearedSeq },
  });

  // Сатрҳои рӯйхат: ҳамсуҳбат, паёми охирин, ҳолати фаъолият.
  async function toChats(viewerId, chats) {
    if (!chats.length) return [];
    const ids = chats.map((chat) => chat.otherId);
    const [people, last, presence] = await Promise.all([
      db.account.findMany({
        where: { id: { in: ids } },
        select: {
          id: true,
          username: true,
          state: true,
          profile: { select: { displayName: true, avatarMediaId: true } },
        },
      }),
      db.message.findMany({
        where: { seq: { in: chats.map((c) => c.lastSeq).filter(Boolean) } },
        include: { media: true },
      }),
      readPresence(db, viewerId, chats, online),
    ]);
    return chats.map((chat) => {
      const account = people.find((row) => row.id === chat.otherId);
      const person = toSender(chat.otherId, account);
      const message = last.find((row) => row.seq === chat.lastSeq);
      return {
        id: chat.id,
        folder: chat.folder,
        // Дархости қабулнашуда: навиштан танҳо баъди Accept.
        pending: chat.pending,
        restricted: chat.restricted,
        blocked: chat.blocked,
        canSend:
          !chat.pending &&
          !chat.blocked &&
          !chat.blockedByOther &&
          !person.deleted,
        canVoice: canVoice(chat),
        // Касе, ки маро бастааст, аксашро нишон намедиҳад.
        other:
          chat.blockedByOther && !person.deleted
            ? { ...person, avatarMediaId: null }
            : person,
        follows: chat.follows,
        followedBy: chat.followedBy,
        unread: chat.unread,
        seenSeq: chat.seenSeq,
        otherSeenSeq: chat.otherSeenSeq,
        otherDeliveredSeq: chat.otherDeliveredSeq,
        presence: presence(chat.otherId),
        lastMessage: message
          ? {
              id: message.id,
              seq: message.seq,
              senderId: message.senderId,
              content: contentOf(message),
              body: message.body,
              createdAt: message.createdAt,
            }
          : null,
      };
    });
  }
  const requireChat = async (id, viewerId, client = db) => {
    const chat = await readChat(client, viewerId, id);
    if (!chat) throw forbidden();
    return chat;
  };
  const page = async (viewerId, chat, where, take = MESSAGES) => {
    const rows = await db.message.findMany({
      where: { AND: [visibleTo(chat), where] },
      orderBy: { seq: "desc" },
      take: take + 1,
      include: messageInclude,
    });
    const shown = rows.slice(0, take);
    return {
      messages: await toMessages(
        db,
        viewerId,
        shown.toReversed(),
        chat.clearedSeq,
      ),
      nextCursor: rows.length > take ? String(shown.at(-1).seq) : null,
    };
  };

  return {
    requireChat,
    async list(viewerId, { folder = "chats", cursor }) {
      if (!FOLDERS.includes(folder)) throw invalid("folder");
      const before = readSeq(cursor, "cursor");
      const name = folder.toUpperCase();
      const rows = await readChats(db, viewerId, {
        where: Prisma.sql`x."folder" = ${name} AND x."lastSeq" IS NOT NULL ${
          before === null
            ? Prisma.empty
            : Prisma.sql`AND x."lastSeq" < ${before}`
        }`,
        limit: PAGE + 1,
      });
      const shown = rows.slice(0, PAGE);
      const requests = await readChats(db, viewerId, {
        where: Prisma.sql`x."folder" <> 'CHATS' AND x."lastSeq" IS NOT NULL`,
      });
      const count = (kind) =>
        requests.filter((row) => row.folder === kind).length;
      return {
        conversations: await toChats(viewerId, shown),
        requestCount: count("REQUESTS"),
        hiddenCount: count("HIDDEN"),
        nextCursor: rows.length > PAGE ? String(shown.at(-1).lastSeq) : null,
      };
    },
    // Чати ҷуфт: нав ё мавҷуда. Ду дархости ҳамзамон як чат мегиранд (ADR-0037).
    async open(viewerId, accountId, { check = true } = {}) {
      if (typeof accountId !== "string" || accountId === viewerId)
        throw invalid("accountId");
      return withTransaction(db, async (tx) => {
        if (check) {
          const other = await tx.account.findUnique({
            where: { id: accountId },
            select: { state: true },
          });
          const block = await blocksBetween(tx, viewerId, accountId);
          if (!isVisible(other) || block.byViewer || block.byOther)
            throw forbidden();
        }
        const key = pairKey(viewerId, accountId);
        await tx.conversation.createMany({
          data: [{ pairKey: key }],
          skipDuplicates: true,
        });
        const { id } = await tx.conversation.findUniqueOrThrow({
          where: { pairKey: key },
        });
        await tx.conversationParticipant.createMany({
          data: [viewerId, accountId].map((member) => ({
            conversationId: id,
            accountId: member,
          })),
          skipDuplicates: true,
        });
        return { id };
      });
    },
    async summary(id, viewerId) {
      return (await toChats(viewerId, [await requireChat(id, viewerId)]))[0];
    },
    async read(id, viewerId) {
      const chat = await requireChat(id, viewerId);
      const [conversation] = await toChats(viewerId, [chat]);
      return { ...conversation, ...(await page(viewerId, chat, {})) };
    },
    async messages(id, viewerId, query) {
      const chat = await requireChat(id, viewerId);
      const around = readSeq(query.around, "around");
      if (around === null) {
        const before = readSeq(query.before, "before");
        return page(
          viewerId,
          chat,
          before === null ? {} : { seq: { lt: before } },
        );
      }
      // Аз чанд паём пеш аз паёми дархостшуда то охир, то рӯйхат дар экран бе холӣ бошад.
      const [first] = await db.message.findMany({
        where: { AND: [visibleTo(chat), { seq: { lte: around } }] },
        orderBy: { seq: "desc" },
        take: 1,
        skip: 15,
        select: { seq: true },
      });
      const found = await page(
        viewerId,
        chat,
        first ? { seq: { gte: first.seq } } : {},
        JUMP,
      );
      return {
        ...found,
        nextCursor: found.nextCursor ?? (first ? String(first.seq) : null),
      };
    },
    // Ҳамаи нав, тағйирёфта ва Unsend баъд аз version (009-AC13).
    async changes(id, viewerId, since) {
      const chat = await requireChat(id, viewerId);
      const rows = await db.message.findMany({
        where: {
          conversationId: id,
          seq: { gt: chat.clearedSeq },
          version: { gt: readSeq(since, "since") ?? 0 },
        },
        orderBy: { version: "asc" },
        take: CHANGES + 1,
        include: messageInclude,
      });
      const [conversation] = await toChats(viewerId, [chat]);
      return {
        conversation,
        messages: await toMessages(
          db,
          viewerId,
          rows.slice(0, CHANGES),
          chat.clearedSeq,
        ),
        more: rows.length > CHANGES,
      };
    },
    async files(id, viewerId, cursor) {
      const chat = await requireChat(id, viewerId);
      const before = readSeq(cursor, "cursor");
      return page(
        viewerId,
        chat,
        {
          media: { kind: { in: ["message-image", "message-video"] } },
          ...(before !== null && { seq: { lt: before } }),
        },
        FILES,
      );
    },
    async accept(id, viewerId) {
      await withTransaction(db, async (tx) => {
        await lockChat(tx, id);
        await requireChat(id, viewerId, tx);
        await tx.conversationParticipant.updateMany({
          where: { conversationId: id, accountId: viewerId, acceptedAt: null },
          data: { acceptedAt: new Date() },
        });
      });
      return this.summary(id, viewerId);
    },
    // Дар дархост ва барои шахси Restrict-шуда Seen намеравад (R-101, R-123). Рақами нав ё null.
    async seen(id, viewerId) {
      return withTransaction(db, async (tx) => {
        await lockChat(tx, id);
        const chat = await requireChat(id, viewerId, tx);
        if (chat.folder !== "CHATS" || !chat.lastSeq) return null;
        await withdrawMessages(tx, viewerId, id);
        if (chat.seenSeq >= chat.lastSeq) return null;
        await tx.conversationParticipant.update({
          where: {
            conversationId_accountId: {
              conversationId: id,
              accountId: viewerId,
            },
          },
          data: { seenSeq: chat.lastSeq, deliveredSeq: chat.lastSeq },
        });
        return { seq: chat.lastSeq, otherId: chat.otherId };
      });
    },
    // Браузери қабулкунанда паёмҳоро гирифт. id нест: ҳамаи чатҳо, ҳангоми пайвастшавӣ.
    async delivered(viewerId, id) {
      const chats = (
        await readChats(db, viewerId, {
          where: Prisma.sql`x."folder" = 'CHATS' AND x."lastSeq" IS NOT NULL ${
            id ? Prisma.sql`AND x."id" = ${id}` : Prisma.empty
          }`,
        })
      ).filter((chat) => chat.hasIncoming);
      const changed = [];
      for (const chat of chats) {
        const { count } = await db.conversationParticipant.updateMany({
          where: {
            conversationId: chat.id,
            accountId: viewerId,
            deliveredSeq: { lt: chat.lastSeq },
          },
          data: { deliveredSeq: chat.lastSeq },
        });
        if (count)
          changed.push({
            conversationId: chat.id,
            otherId: chat.otherId,
            seq: chat.lastSeq,
          });
      }
      return changed;
    },
    // Таърих танҳо барои ҳамин шахс пок мешавад (R-104).
    async clear(id, viewerId) {
      await withTransaction(db, async (tx) => {
        await lockChat(tx, id);
        await requireChat(id, viewerId, tx);
        const { _max } = await tx.message.aggregate({
          where: { conversationId: id },
          _max: { seq: true },
        });
        await tx.conversationParticipant.update({
          where: {
            conversationId_accountId: {
              conversationId: id,
              accountId: viewerId,
            },
          },
          data: { clearedSeq: _max.seq ?? 0 },
        });
        await withdrawMessages(tx, viewerId, id);
      });
      return { id };
    },
    // Чатҳо аз рӯйи ном, паёмҳо аз рӯйи матн, бо се навишти 007 ва танҳо аз чатҳои худи корбар (009-AC8).
    async search(viewerId, q) {
      if (typeof q !== "string" || !q.trim()) throw invalid("q", "REQUIRED");
      if (q.length > 100) throw invalid("q", "TOO_LONG");
      if (!q.isWellFormed() || q.includes("\0")) throw invalid("q");
      const text = q.normalize("NFC").trim().replace(/^@/, "");
      const chats = await readChats(db, viewerId, {
        where: Prisma.sql`x."lastSeq" IS NOT NULL AND search_key(${text}) <> '' AND EXISTS (
          SELECT 1 FROM "Account" a LEFT JOIN "Profile" p ON p."accountId" = a."id"
          WHERE a."id" = x."otherId" AND a."state" = 'ACTIVE' AND (
            strpos(search_key(a."username"), search_key(${text})) > 0 OR
            strpos(search_key(coalesce(p."displayName", '')), search_key(${text})) > 0))`,
        limit: PAGE,
      });
      const hits = await db.$queryRaw`
        SELECT m."id" FROM "Message" m
        JOIN "ConversationParticipant" me
          ON me."conversationId" = m."conversationId" AND me."accountId" = ${viewerId}
        WHERE m."unsentAt" IS NULL AND m."seq" > me."clearedSeq" AND (
          (search_key(${text}) <> '' AND strpos(search_key(m."body"), search_key(${text})) > 0)
          OR m."body" ILIKE ${`%${literal(text)}%`})
        ORDER BY m."seq" DESC LIMIT ${PAGE}`;
      const rows = await db.message.findMany({
        where: { id: { in: hits.map((row) => row.id) } },
        orderBy: { seq: "desc" },
        select: {
          id: true,
          seq: true,
          conversationId: true,
          senderId: true,
          body: true,
          createdAt: true,
        },
      });
      const ids = [...new Set(rows.map((row) => row.conversationId))];
      const owners = ids.length
        ? await toChats(
            viewerId,
            await readChats(db, viewerId, {
              where: Prisma.sql`x."id" IN (${Prisma.join(ids)})`,
            }),
          )
        : [];
      return {
        conversations: await toChats(viewerId, chats),
        messages: rows.map((row) => ({
          ...row,
          other: owners.find((chat) => chat.id === row.conversationId)?.other,
        })),
      };
    },
    unread: (viewerId) => countUnreadChats(db, viewerId),
  };
}
