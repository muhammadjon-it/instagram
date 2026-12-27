import { Prisma } from "@prisma/client";
import { withTransaction } from "../db/transaction.js";
import { appError, forbidden, invalid } from "../utils/errors.js";
import { isVisible } from "./accountState.js";
import { countUnreadChats, lockChat, readChat, readChats } from "./chatRows.js";
import {
  canSee,
  canVoice,
  contentOf,
  messageInclude,
  readEvents,
  seqRange,
  toMessages,
  toSender,
} from "./message.js";
import { withdrawMessages } from "./notify.js";
import { pairKey } from "./pairKey.js";
import { readPresence } from "./presence.js";
import { blocksBetween } from "./restriction.js";
import { mayVanish } from "./vanish.js";

const PAGE = 20;
const MESSAGES = 30;
const FILES = 24;
const CHANGES = 200;
const JUMP = 1000;
const FOLDERS = ["chats", "requests", "hidden", "archived"];
export const MAX_PINNED = 3;
const HOUR = 60 * 60_000;
// То бекор кардан: санаи хеле дур, то дар ҳама ҷо як муқоиса кифоя бошад (013-AC2).
const FOREVER = new Date("9999-12-31T00:00:00.000Z");
const MUTES = {
  "15m": HOUR / 4,
  "1h": HOUR,
  "8h": 8 * HOUR,
  "24h": 24 * HOUR,
};
const THEMES = ["LIGHT", "DARK"];
// Бойгонӣ папкаи ҷудо нест: чат дар CHATS мемонад, танҳо дар рӯйхати дигар намоён аст (013-AC3).
const inFolder = (folder) =>
  folder === "archived"
    ? Prisma.sql`x."folder" = 'CHATS' AND x."archivedAt" IS NOT NULL AND x."lastSeq" IS NOT NULL`
    : folder === "chats"
      ? Prisma.sql`x."folder" = 'CHATS' AND x."archivedAt" IS NULL AND x."lastSeq" IS NOT NULL`
      : Prisma.sql`x."folder" = ${folder.toUpperCase()} AND x."lastSeq" IS NOT NULL`;

const readSeq = (value, field) => {
  if (value === undefined || value === "") return null;
  if (!/^\d{1,9}$/.test(value)) throw invalid(field);
  return Number(value);
};
const literal = (text) => text.replace(/[\\%_]/g, "\\$&");

// online: оё ҳисоб ҳоло пайвасти кушода дорад.
export function createConversationService(
  db,
  { online = () => false, now = () => new Date() } = {},
) {
  const visibleTo = (chat) => ({
    conversationId: chat.id,
    unsentAt: null,
    seq: seqRange(chat),
  });

  // Иштирокчиёни ҳозираи гурӯҳҳо бо тартиби дохилшавӣ.
  // Аз канал танҳо соҳиб ва шумора: рӯйхати аъзоён ба ҳама намеравад (R-177).
  async function readMembers(chats) {
    const ids = chats.filter((chat) => chat.isGroup).map((chat) => chat.id);
    if (!ids.length) return () => null;
    const channels = chats.filter((chat) => chat.isChannel);
    const counts = channels.length
      ? await db.conversationParticipant.groupBy({
          by: ["conversationId"],
          where: {
            conversationId: { in: channels.map((chat) => chat.id) },
            leftSeq: null,
          },
          _count: { _all: true },
        })
      : [];
    const rows = await db.conversationParticipant.findMany({
      where: {
        leftSeq: null,
        OR: [
          {
            conversationId: { in: ids },
            conversation: { isChannel: false },
          },
          ...channels.map((chat) => ({
            conversationId: chat.id,
            accountId: chat.adminId ?? "",
          })),
        ],
      },
      orderBy: [{ joinedAt: "asc" }, { accountId: "asc" }],
      include: {
        account: {
          select: {
            username: true,
            state: true,
            role: true,
            profile: { select: { displayName: true, avatarMediaId: true } },
          },
        },
      },
    });
    return (chat) =>
      chat.isGroup
        ? {
            title: chat.title,
            avatarMediaId: chat.avatarMediaId,
            adminId: chat.adminId,
            left: chat.leftSeq !== null,
            isChannel: chat.isChannel,
            memberCount: chat.isChannel
              ? (counts.find((row) => row.conversationId === chat.id)?._count
                  ._all ?? 0)
              : null,
            members: rows
              .filter((row) => row.conversationId === chat.id)
              .map((row) => ({
                ...toSender(row.accountId, row.account),
                // Кӣ дидааст (014-AC9). Барои касе, ки баромад, хабари нав нест.
                seenSeq: chat.leftSeq === null ? row.seenSeq : 0,
                joinedAt: row.joinedAt,
              })),
          }
        : null;
  }

  // Сатрҳои рӯйхат: ҳамсуҳбат ё гурӯҳ, паёми охирин, ҳолати фаъолият.
  async function toChats(viewerId, chats) {
    if (!chats.length) return [];
    const ids = chats.map((chat) => chat.otherId).filter(Boolean);
    const [people, last, presence, group, pins] = await Promise.all([
      db.account.findMany({
        where: { id: { in: ids } },
        select: {
          id: true,
          username: true,
          state: true,
          role: true,
          profile: { select: { displayName: true, avatarMediaId: true } },
        },
      }),
      db.message.findMany({
        where: { seq: { in: chats.map((c) => c.lastSeq).filter(Boolean) } },
        include: { media: true, sender: messageInclude.sender },
      }),
      readPresence(db, viewerId, chats, online),
      readMembers(chats),
      db.message.findMany({
        where: {
          conversationId: { in: chats.map((chat) => chat.id) },
          pinnedAt: { not: null },
        },
        orderBy: { pinnedAt: "desc" },
        include: { media: true, sender: messageInclude.sender },
      }),
    ]);
    const event = await readEvents(db, last);
    return chats.map((chat) => {
      const account = people.find((row) => row.id === chat.otherId);
      const person = chat.isGroup ? null : toSender(chat.otherId, account);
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
          (chat.isGroup
            ? chat.leftSeq === null &&
              (!chat.isChannel || chat.adminId === viewerId)
            : !person.deleted),
        canVoice: canVoice(chat),
        // Касе, ки маро бастааст, аксашро нишон намедиҳад.
        other:
          chat.blockedByOther && !person.deleted
            ? { ...person, avatarMediaId: null }
            : person,
        group: group(chat),
        // Танҳо барои худи бинанда (013-AC5)
        pinned: Boolean(chat.pinnedAt),
        archived: Boolean(chat.archivedAt),
        mutedUntil: chat.mutedUntil > now() ? chat.mutedUntil : null,
        theme: chat.theme,
        wallpaperId: chat.wallpaperId,
        // Барои ҳамаи иштирокчиён (R-171, R-173)
        vanishing: chat.vanishing,
        canVanish: mayVanish(chat),
        pins: pins
          .filter(
            (row) => row.conversationId === chat.id && canSee(chat, row.seq),
          )
          .map((row) => ({
            id: row.id,
            seq: row.seq,
            senderId: row.senderId,
            sender: toSender(row.senderId, row.sender),
            content: contentOf(row),
            body: row.body ?? row.poll?.question ?? row.plan?.title ?? null,
            event: null,
          })),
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
              sender: toSender(message.senderId, message.sender),
              content: contentOf(message),
              body: message.body,
              event: event(message),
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

  const update = (tx, id, viewerId, data) =>
    tx.conversationParticipant.update({
      where: {
        conversationId_accountId: { conversationId: id, accountId: viewerId },
      },
      data,
    });

  return {
    requireChat,
    describe: toChats,
    async list(viewerId, { folder = "chats", cursor }) {
      if (!FOLDERS.includes(folder)) throw invalid("folder");
      const before = readSeq(cursor, "cursor");
      const inThis = inFolder(folder);
      // Чатҳои маҳкам танҳо болои саҳифаи аввал меоянд (013-AC1).
      const pinned =
        folder === "chats" && before === null
          ? await readChats(db, viewerId, {
              where: Prisma.sql`${inThis} AND x."pinnedAt" IS NOT NULL`,
            })
          : [];
      const rows = await readChats(db, viewerId, {
        where: Prisma.sql`${inThis} ${
          folder === "chats"
            ? Prisma.sql`AND x."pinnedAt" IS NULL`
            : Prisma.empty
        } ${
          before === null
            ? Prisma.empty
            : Prisma.sql`AND x."lastSeq" < ${before}`
        }`,
        limit: PAGE + 1,
      });
      const shown = rows.slice(0, PAGE);
      const aside = await readChats(db, viewerId, {
        where: Prisma.sql`(x."folder" <> 'CHATS' OR x."archivedAt" IS NOT NULL) AND x."lastSeq" IS NOT NULL`,
      });
      const count = (kind) => aside.filter((row) => row.folder === kind).length;
      return {
        conversations: await toChats(viewerId, [...pinned, ...shown]),
        requestCount: count("REQUESTS"),
        hiddenCount: count("HIDDEN"),
        archivedCount: count("CHATS"),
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
            select: { state: true, role: true },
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
          seq: seqRange(chat),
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
    // Маҳкам, Mute, бойгонӣ ва мавзӯъ: сутунҳои худи иштирокчӣ, пас дигарон онҳоро намебинанд (013-AC5).
    async configure(id, viewerId, input) {
      const { pinned, mute, archived, theme, wallpaperId } = input;
      const data = {};
      for (const [name, value] of Object.entries({ pinned, archived }))
        if (value !== undefined && typeof value !== "boolean")
          throw invalid(name);
      if (mute !== undefined) {
        if (mute === null) data.mutedUntil = null;
        else if (mute === "forever") data.mutedUntil = FOREVER;
        else if (typeof mute === "string" && Object.hasOwn(MUTES, mute))
          data.mutedUntil = new Date(now().getTime() + MUTES[mute]);
        else throw invalid("mute");
      }
      if (theme !== undefined) {
        if (theme !== null && !THEMES.includes(theme)) throw invalid("theme");
        data.theme = theme;
      }
      if (wallpaperId !== undefined) {
        if (wallpaperId !== null) {
          const media = await db.media.findUnique({
            where: { id: String(wallpaperId) },
          });
          if (media?.ownerId !== viewerId) throw forbidden();
          if (media.kind !== "chat-wallpaper") throw invalid("wallpaperId");
          if (media.state !== "PUBLISHED")
            throw appError(409, "MEDIA_NOT_READY");
        }
        data.wallpaperId = wallpaperId;
      }
      if (archived !== undefined) {
        data.archivedAt = archived ? now() : null;
        if (archived) data.pinnedAt = null;
      }
      if (pinned !== undefined && !(pinned && archived))
        data.pinnedAt = pinned ? now() : null;
      if (!Object.keys(data).length) throw invalid("conversation");
      await withTransaction(db, async (tx) => {
        // Ду маҳкамкунии ҳамзамон пайи ҳам мераванд, вагарна чоруми он мегузарад.
        await tx.$queryRaw`SELECT "id" FROM "Account" WHERE "id" = ${viewerId} FOR NO KEY UPDATE`;
        const chat = await requireChat(id, viewerId, tx);
        if (chat.folder !== "CHATS" && (pinned || archived)) throw forbidden();
        if (data.pinnedAt && !chat.pinnedAt) {
          if (chat.archivedAt && archived === undefined)
            throw invalid("pinned");
          const others = await readChats(tx, viewerId, {
            where: Prisma.sql`${inFolder("chats")} AND x."pinnedAt" IS NOT NULL`,
          });
          if (others.length >= MAX_PINNED)
            throw appError(409, "CHAT_PIN_LIMIT");
        }
        await update(tx, id, viewerId, data);
      });
      return this.summary(id, viewerId);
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
        await update(tx, id, viewerId, {
          seenSeq: chat.lastSeq,
          deliveredSeq: chat.lastSeq,
        });
        return {
          seq: chat.lastSeq,
          otherId: chat.otherId,
          isChannel: chat.isChannel,
        };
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
        await update(tx, id, viewerId, {
          clearedSeq: _max.seq ?? 0,
          pinnedAt: null,
          archivedAt: null,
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
        where: Prisma.sql`x."lastSeq" IS NOT NULL AND search_key(${text}) <> '' AND (
          strpos(search_key(coalesce(x."title", '')), search_key(${text})) > 0 OR EXISTS (
          SELECT 1 FROM "Account" a LEFT JOIN "Profile" p ON p."accountId" = a."id"
          WHERE (a."id" = x."otherId" OR (x."isGroup" AND NOT x."isChannel" AND x."leftSeq" IS NULL AND EXISTS (
            SELECT 1 FROM "ConversationParticipant" g WHERE g."conversationId" = x."id"
              AND g."accountId" = a."id" AND g."accountId" <> ${viewerId} AND g."leftSeq" IS NULL)))
          AND a."state" = 'ACTIVE' AND a."role" = 'USER' AND (
            strpos(search_key(a."username"), search_key(${text})) > 0 OR
            strpos(search_key(coalesce(p."displayName", '')), search_key(${text})) > 0)))`,
        limit: PAGE,
      });
      const hits = await db.$queryRaw`
        SELECT m."id" FROM "Message" m
        JOIN "ConversationParticipant" me
          ON me."conversationId" = m."conversationId" AND me."accountId" = ${viewerId}
        WHERE m."unsentAt" IS NULL AND m."seq" > me."clearedSeq"
          AND m."seq" <= coalesce(me."leftSeq", 2147483647) AND (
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
        messages: rows.map((row) => {
          const chat = owners.find(({ id }) => id === row.conversationId);
          return {
            ...row,
            other: chat?.other ?? null,
            group: chat?.group ?? null,
          };
        }),
      };
    },
    unread: (viewerId) => countUnreadChats(db, viewerId),
  };
}
