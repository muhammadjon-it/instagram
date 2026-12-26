import { withTransaction } from "../db/transaction.js";
import { appError, forbidden, invalid } from "../utils/errors.js";
import { visibleAccount } from "./accountState.js";
import { readRequired, readText } from "./caption.js";
import { createConversationService } from "./conversation.js";
import { requireList } from "./peopleLists.js";
import { keysOf, mediaKeys } from "./postFiles.js";
import { DAY_MS, toMedia } from "./publication.js";
import { notify } from "./notify.js";
import { notBlocked } from "./relations.js";

export const MAX_INSTANT_CAPTION = 60;
const MAX_RECIPIENTS = 500;
const COLLAGE = { min: 2, max: 6 };
const LIMIT = 100;
const PAGE = 24;
// Соҳиб нусхаро 1 сол дорад (013-AC21).
export const KEEP_INSTANT_MS = 365 * DAY_MS;

const EMOJI = /^\p{RGI_Emoji}$/v;
const unopened = { openedAt: null, removedAt: null };
const mutual = (id) => ({
  followers: { some: { followerId: id, status: "ACCEPTED" } },
  following: { some: { followingId: id, status: "ACCEPTED" } },
});
const toPerson = ({ id, username, profile }) => ({
  id,
  username,
  displayName: profile?.displayName ?? null,
  avatarMediaId: profile?.avatarMediaId ?? null,
});

// Instant-и кушоданашаванда: қабулкунанда, надида, то 24 соат, ва ҳуқуқ ҳоло ҳам ҳаст (013-AC17, 013-AC19).
const openable = (viewerId, now) => {
  const mine = (viaClose) => ({
    some: { ...unopened, accountId: viewerId, viaClose },
  });
  return {
    expiresAt: { gt: now },
    account: notBlocked(viewerId),
    OR: [
      {
        audience: { not: "LIST" },
        recipients: mine(false),
        account: mutual(viewerId),
      },
      {
        audience: "LIST",
        recipients: mine(false),
        list: { members: { some: { accountId: viewerId } } },
      },
      {
        recipients: mine(true),
        account: { closeFriends: { some: { friendId: viewerId } } },
      },
    ],
  };
};

// Emoji-и аз ҳама бисёр ва шумораи ҳамаи реаксияҳо.
function topReaction(recipients) {
  const all = recipients.map((row) => row.reaction).filter(Boolean);
  if (!all.length) return null;
  const countOf = (emoji) => all.filter((one) => one === emoji).length;
  const [emoji] = [...new Set(all)].sort((a, b) => countOf(b) - countOf(a));
  return { emoji, count: all.length };
}

// Ба кӣ фиристодан мумкин аст: дӯстони ҳарду тараф обуна ва Close Friends, ҳамеша бе Block.
async function readPeople(tx, ownerId) {
  const find = (where) =>
    tx.account.findMany({
      where: { AND: [{ id: { not: ownerId } }, notBlocked(ownerId), where] },
      include: { profile: true },
      orderBy: { username: "asc" },
      take: MAX_RECIPIENTS,
    });
  const [friends, close] = await Promise.all([
    find(mutual(ownerId)),
    find({ closeFriendOf: { some: { ownerId } } }),
  ]);
  return { friends, close };
}
// Рӯйхати худӣ (R-179): узвҳояш дар ҳамин лаҳза, бе Block.
const readListed = async (tx, ownerId, listId) =>
  (
    await tx.peopleListMember.findMany({
      where: { listId, account: notBlocked(ownerId) },
      select: { accountId: true },
      take: MAX_RECIPIENTS,
    })
  ).map((row) => row.accountId);
function readIds(value, field) {
  if (value === undefined) return [];
  if (
    !Array.isArray(value) ||
    value.length > MAX_RECIPIENTS ||
    !value.every((id) => typeof id === "string" && id)
  )
    throw invalid(field);
  return [...new Set(value)];
}

export function createInstantService(db, { now = () => new Date() } = {}) {
  const requireOwn = async (tx, id, ownerId) => {
    const row = await tx.instant.findUnique({ where: { id } });
    if (row?.accountId !== ownerId) throw forbidden();
    return row;
  };
  // Акси навбори худ, ки ҳанӯз истифода нашудааст.
  const requireMedia = async (tx, mediaId, ownerId) => {
    if (typeof mediaId !== "string" || !mediaId) throw invalid("mediaId");
    await tx.$queryRaw`SELECT "id" FROM "Media" WHERE "id" = ${mediaId} FOR UPDATE`;
    const media = await tx.media.findUnique({
      where: { id: mediaId },
      include: { instant: { select: { id: true } } },
    });
    if (media?.ownerId !== ownerId) throw forbidden();
    if (media.kind !== "instant") throw invalid("mediaId", "WRONG_KIND");
    if (media.state !== "PUBLISHED") throw appError(409, "MEDIA_NOT_READY");
    if (media.instant) throw appError(409, "CONFLICT");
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
          author: toPerson(account),
        })),
      };
    },
    async people(ownerId) {
      const { friends, close } = await readPeople(db, ownerId);
      return { friends: friends.map(toPerson), close: close.map(toPerson) };
    },
    // friends ва close: ID-ҳои интихобшуда аз ҳар рӯйхат. Касе, ки ҳоло дигар дар рӯйхат нест, намегирад.
    // listId: ба ҷойи онҳо рӯйхати худӣ.
    async create(accountId, { mediaId, caption, listId, ...chosen }) {
      const friendIds = readIds(chosen.friends, "friends");
      const closeIds = readIds(chosen.close, "close");
      const text =
        caption === undefined || caption === null
          ? null
          : (readText(caption, "caption", MAX_INSTANT_CAPTION)?.trim() ?? null);
      return withTransaction(db, async (tx) => {
        await requireMedia(tx, mediaId, accountId);
        const { friends, close } = await readPeople(tx, accountId);
        const pick = (people, ids) =>
          people.map(({ id }) => id).filter((id) => ids.includes(id));
        const mutualIds = pick(friends, friendIds);
        const onlyClose = pick(close, closeIds).filter(
          (id) => !mutualIds.includes(id),
        );
        const list = listId ? await requireList(tx, accountId, listId) : null;
        const recipients = list
          ? await readListed(tx, accountId, list)
          : [...mutualIds, ...onlyClose];
        if (!recipients.length) throw appError(409, "NO_RECIPIENTS");
        const createdAt = now();
        const { id } = await tx.instant.create({
          data: {
            accountId,
            mediaId,
            caption: text,
            audience: list
              ? "LIST"
              : mutualIds.length
                ? "FRIENDS"
                : "CLOSE_FRIENDS",
            listId: list,
            createdAt,
            expiresAt: new Date(createdAt.getTime() + DAY_MS),
            recipients: {
              createMany: {
                data: recipients.map((friendId) => ({
                  accountId: friendId,
                  viaClose: onlyClose.includes(friendId),
                })),
              },
            },
          },
        });
        return { id, recipients };
      });
    },
    // Коллаж аз аксҳои худ: танҳо дар архиви соҳиб мемонад, ба касе намеравад.
    async createCollage(accountId, { mediaId, ids: value }) {
      const ids = readIds(value, "ids");
      if (ids.length < COLLAGE.min || ids.length > COLLAGE.max)
        throw invalid("ids");
      return withTransaction(db, async (tx) => {
        await requireMedia(tx, mediaId, accountId);
        const own = await tx.instant.count({
          where: { id: { in: ids }, accountId },
        });
        if (own !== ids.length) throw forbidden();
        const createdAt = now();
        const { id } = await tx.instant.create({
          data: {
            accountId,
            mediaId,
            collage: true,
            createdAt,
            expiresAt: createdAt,
          },
        });
        return { id };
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
        ownerId: row.accountId,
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
        where: { ...unopened, instantId: id, accountId: viewerId },
        data: { openedAt: now() },
      });
      if (!count) throw forbidden();
    },
    // Имитатсия: браузер скриншотро намебинад, танҳо тарк кардани равзанаро. Соҳиб як бор хабар мегирад.
    async screenshot(id, viewerId) {
      return withTransaction(db, async (tx) => {
        const row = await tx.instant.findFirst({
          where: {
            id,
            recipients: {
              some: { accountId: viewerId, openedAt: { not: null } },
            },
          },
          select: { accountId: true },
        });
        if (!row) throw forbidden();
        const { count } = await tx.instantRecipient.updateMany({
          where: { instantId: id, accountId: viewerId, screenshotAt: null },
          data: { screenshotAt: now() },
        });
        if (count)
          await notify(tx, row.accountId, {
            kind: "INSTANT_SCREENSHOT",
            actorId: viewerId,
            instantId: id,
          });
        return { ownerId: row.accountId };
      });
    },
    // Undo (013-AC18): аз касоне, ки ҳанӯз надидаанд. Дар Archive-и соҳиб «Нест шуд» мемонад.
    async undo(id, ownerId) {
      return withTransaction(db, async (tx) => {
        await requireOwn(tx, id, ownerId);
        const where = { ...unopened, instantId: id };
        const rows = await tx.instantRecipient.findMany({
          where,
          select: { accountId: true },
        });
        const { count } = await tx.instantRecipient.updateMany({
          where,
          data: { removedAt: now() },
        });
        return { recipients: rows.map((row) => row.accountId), undone: count };
      });
    },
    // Ҳолати ҳар қабулкунанда, танҳо барои соҳиб.
    async statuses(id, ownerId) {
      const { expiresAt } = await requireOwn(db, id, ownerId);
      const rows = await db.instantRecipient.findMany({
        where: { instantId: id, account: notBlocked(ownerId) },
        include: { account: { include: { profile: true } } },
        orderBy: { account: { username: "asc" } },
      });
      return {
        recipients: rows.map((row) => ({
          account: toPerson(row.account),
          status: row.openedAt
            ? "OPENED"
            : row.removedAt || expiresAt <= now()
              ? "REMOVED"
              : "SENT",
          screenshot: Boolean(row.screenshotAt),
          reaction: row.reaction,
        })),
      };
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
      const sent = await messages.send({
        conversationId: conversation.id,
        senderId,
        clientMessageId,
        body: text,
      });
      // Emoji-и охирин дар бойгонии соҳиб ҳам намоён аст.
      if (EMOJI.test(text))
        await db.instantRecipient.update({
          where: {
            instantId_accountId: { instantId: id, accountId: senderId },
          },
          data: { reaction: text },
        });
      return { sent, ownerId: row.accountId };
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
        include: {
          media: true,
          recipients: {
            where: { removedAt: null },
            select: { openedAt: true, reaction: true },
          },
        },
      });
      const shown = rows.slice(0, PAGE);
      return {
        instants: shown.map((row) => ({
          id: row.id,
          media: toMedia(row.media),
          caption: row.caption,
          audience: row.audience,
          collage: row.collage,
          createdAt: row.createdAt,
          expiresAt: row.expiresAt,
          sentTo: row.recipients.length,
          openedBy: row.recipients.filter((item) => item.openedAt).length,
          reactions: topReaction(row.recipients),
        })),
        nextCursor: rows.length > PAGE ? shown.at(-1).id : null,
      };
    },
    // Калидҳои файлро медиҳад: файл танҳо баъди commit нест мешавад.
    async remove(id, ownerId) {
      return withTransaction(db, async (tx) => {
        const row = await requireOwn(tx, id, ownerId);
        const waiting = await tx.instantRecipient.findMany({
          where: { ...unopened, instantId: id },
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
