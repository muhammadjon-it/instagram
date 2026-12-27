import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { withTransaction } from "../db/transaction.js";
import { appError, forbidden, invalid } from "../utils/errors.js";
import { isVisible } from "./accountState.js";
import { readCards, requireCard } from "./card.js";
import { lockChat, readChat } from "./chatRows.js";
import { hasHiddenWord } from "./hiddenWords.js";
import { notifyMessage, withdrawMessages } from "./notify.js";
import { toMedia } from "./publication.js";
import { readPlan, readPoll, toPlan, toPoll } from "./chatCards.js";
import { markShare } from "./shareMark.js";

export const MAX_BODY = 1000;
export const EDIT_MS = 15 * 60_000;
const KINDS = ["message-image", "message-video", "message-voice"];

const senderSelect = {
  username: true,
  state: true,
  role: true,
  profile: { select: { displayName: true, avatarMediaId: true } },
};
export const messageInclude = {
  media: true,
  sender: { select: senderSelect },
  reactions: { orderBy: [{ createdAt: "asc" }, { accountId: "asc" }] },
  pollVotes: { include: { account: { select: senderSelect } } },
  planAnswers: { include: { account: { select: senderSelect } } },
  replyTo: { include: { media: true, sender: { select: senderSelect } } },
};
// Барои ҳисоби ҳазфшуда ё пинҳон ба ҷойи ном аломати deleted меояд (R-125).
export const toSender = (id, sender) =>
  isVisible(sender)
    ? {
        id,
        username: sender.username,
        displayName: sender.profile?.displayName ?? null,
        avatarMediaId: sender.profile?.avatarMediaId ?? null,
        deleted: false,
      }
    : { id, deleted: true };

// Навъ барои сатри рӯйхат ва порчаи ҷавоб.
export const contentOf = (m) =>
  m.event
    ? "EVENT"
    : m.media
      ? ({ "message-image": "IMAGE", "message-video": "VIDEO" }[m.media.kind] ??
        "VOICE")
      : m.poll
        ? "POLL"
        : m.plan
          ? "PLAN"
          : (m.cardKind ?? "TEXT");

const toReply = (row, clearedSeq) => {
  if (!row.replyToId) return null;
  const { replyTo } = row;
  return !replyTo || replyTo.unsentAt || replyTo.seq <= clearedSeq
    ? { available: false }
    : {
        available: true,
        id: replyTo.id,
        seq: replyTo.seq,
        senderId: replyTo.senderId,
        sender: toSender(replyTo.senderId, replyTo.sender),
        content: contentOf(replyTo),
        body: replyTo.body,
        media:
          replyTo.media && replyTo.media.kind !== "message-voice"
            ? toMedia(replyTo.media)
            : null,
      };
};

// Рақамҳое, ки ин бинанда мебинад: баъд аз таърихи ҳазфкардааш ва то баромаданаш аз гурӯҳ (014-AC5).
export const seqRange = ({ clearedSeq, leftSeq = null }) => ({
  gt: clearedSeq,
  ...(leftSeq !== null && { lte: leftSeq }),
});
export const canSee = ({ clearedSeq, leftSeq = null }, seq) =>
  seq > clearedSeq && (leftSeq === null || seq <= leftSeq);

// Сатри хурди гурӯҳ ё занг: ба ҷойи ID-ҳо номи одамон меояд.
export async function readEvents(db, rows) {
  const ids = rows.flatMap((row) => row.event?.targetIds ?? []);
  const people = ids.length
    ? await db.account.findMany({
        where: { id: { in: [...new Set(ids)] } },
        select: { id: true, ...senderSelect },
      })
    : [];
  return ({ event }) => {
    if (!event) return null;
    const { targetIds, ...rest } = event;
    return {
      ...rest,
      targets: (targetIds ?? []).map((id) =>
        toSender(
          id,
          people.find((row) => row.id === id),
        ),
      ),
    };
  };
}
// Танҳо дар дохили транзаксия ва баъди lockChat.
export const addEvent = (tx, { conversationId, senderId, event, at }) =>
  tx.message.create({
    data: {
      conversationId,
      senderId,
      clientMessageId: `event:${randomUUID()}`,
      event,
      createdAt: at,
    },
  });

// Паёмҳо барои як бинанда. clearedSeq: таърихе, ки ӯ ҳазф кардааст.
export async function toMessages(db, viewerId, rows, clearedSeq = 0) {
  const card = await readCards(
    db,
    viewerId,
    rows.filter((row) => !row.unsentAt),
  );
  const event = await readEvents(db, rows);
  return rows.map((row) => ({
    id: row.id,
    conversationId: row.conversationId,
    seq: row.seq,
    version: row.version,
    senderId: row.senderId,
    clientMessageId: row.clientMessageId,
    createdAt: row.createdAt,
    ...(row.unsentAt
      ? { unsent: true }
      : {
          unsent: false,
          sender: toSender(row.senderId, row.sender),
          content: contentOf(row),
          body: row.body,
          media: row.media ? toMedia(row.media) : null,
          card: card(row),
          poll: toPoll(row, viewerId),
          plan: toPlan(row, viewerId),
          vanish: row.vanish,
          pinned: Boolean(row.pinnedAt),
          event: event(row),
          replyTo: toReply(row, clearedSeq),
          reactions: row.reactions.map(({ accountId, emoji }) => ({
            accountId,
            emoji,
          })),
          editedAt: row.editedAt,
        }),
  }));
}

export function readBody(body) {
  if (typeof body !== "string" || !body.trim()) throw invalid("body");
  if (body.length > MAX_BODY) throw invalid("body", "TOO_LONG");
  if (!body.isWellFormed() || body.includes("\0")) throw invalid("body");
  return body;
}
const isEmoji = (value) =>
  typeof value === "string" && /^\p{RGI_Emoji}$/v.test(value);

// Рақами нави тағйир: браузер баъди қатъи шабака аз рӯйи он мепурсад.
export const touch = (tx, id) =>
  tx.$executeRaw`UPDATE "Message" SET "version" = nextval(pg_get_serial_sequence('"Message"', 'version')) WHERE "id" = ${id}`;

// Чат барои навиштан: иштирокчӣ, бе Block, ҳисоби дигар фаъол, дархост қабул шудааст.
// Дар гурӯҳ Block монеа нест (014-AC7), танҳо баромадан.
export async function openChat(tx, conversationId, viewerId) {
  const chat = await readChat(tx, viewerId, conversationId);
  if (!chat) throw forbidden();
  if (chat.isGroup) {
    if (chat.leftSeq !== null) throw forbidden();
  } else {
    const other = await tx.account.findUnique({
      where: { id: chat.otherId },
      select: { state: true, role: true },
    });
    if (!isVisible(other) || chat.blocked || chat.blockedByOther)
      throw forbidden();
  }
  if (chat.pending) throw appError(409, "REQUEST_PENDING");
  return chat;
}

// Дигар иштирокчиёни ҳозираи чат.
export const othersOf = async (tx, chat, viewerId) =>
  chat.isGroup
    ? (
        await tx.conversationParticipant.findMany({
          where: {
            conversationId: chat.id,
            accountId: { not: viewerId },
            leftSeq: null,
          },
          select: { accountId: true },
        })
      ).map((row) => row.accountId)
    : [chat.otherId];

// Огоҳинома танҳо дар Chats: на дар дархост, на ҳангоми Mute (R-103), на вақте чат дар экран аст.
export async function tellOthers(
  tx,
  chat,
  { senderId, storyId = null, at, watching },
) {
  for (const recipientId of await othersOf(tx, chat, senderId)) {
    const theirs = await readChat(tx, recipientId, chat.id);
    if (
      theirs.folder === "CHATS" &&
      !(theirs.mutedUntil > at) &&
      !watching(recipientId, chat.id)
    )
      await notifyMessage(tx, {
        recipientId,
        actorId: senderId,
        conversationId: chat.id,
        storyId,
        at,
      });
  }
}
// Hidden Words танҳо дархости чати дунафараро ба Hidden Requests мебарад.
const flaggedFor = async (tx, chat, body) =>
  chat.isGroup ? false : hasHiddenWord(tx, chat.otherId, body);

// Паёме, ки ин корбар ҳоло мебинад. Сатри гурӯҳ ё зангро иваз кардан мумкин нест.
export async function openMessage(tx, id, viewerId) {
  const found = await tx.message.findUnique({
    where: { id: String(id) },
    select: { conversationId: true },
  });
  if (!found) throw forbidden();
  await lockChat(tx, found.conversationId);
  const chat = await readChat(tx, viewerId, found.conversationId);
  const message = await tx.message.findUnique({
    where: { id },
    include: messageInclude,
  });
  if (!chat || message.unsentAt || message.event || !canSee(chat, message.seq))
    throw forbidden();
  return { chat, message };
}

// Мазмун барои ҳама нест мешавад, сатр барои хабар мемонад. Калидҳои файлро медиҳад: он баъди commit нест мешавад.
export async function erase(tx, message, now) {
  const { id } = message;
  await tx.messageReaction.deleteMany({ where: { messageId: id } });
  await tx.pollVote.deleteMany({ where: { messageId: id } });
  await tx.planAnswer.deleteMany({ where: { messageId: id } });
  await tx.message.update({
    where: { id },
    data: {
      body: null,
      mediaId: null,
      cardKind: null,
      cardId: null,
      poll: Prisma.DbNull,
      plan: Prisma.DbNull,
      remindAt: null,
      pinnedAt: null,
      replyToId: null,
      unsentAt: now,
    },
  });
  await touch(tx, id);
  // Файли паёми шикоятшуда мемонад (009-AC33).
  const reported = await tx.report.count({
    where: { kind: "MESSAGE", targetId: id },
  });
  if (!message.media || reported) return [];
  const { objectKey, displayKey } = await tx.media.delete({
    where: { id: message.mediaId },
  });
  return [objectKey, displayKey].filter(Boolean);
}

// watching(accountId, conversationId): ҳамсуҳбат ҳамин чатро ҳоло дар экран дорад.
export function createMessageService(
  db,
  { now = () => new Date(), watching = () => false } = {},
) {
  async function readFile(tx, senderId, mediaId, chat) {
    if (typeof mediaId !== "string" || !mediaId) throw invalid("mediaId");
    await tx.$queryRaw`SELECT "id" FROM "Media" WHERE "id" = ${mediaId} FOR UPDATE`;
    const media = await tx.media.findUnique({
      where: { id: mediaId },
      include: { messages: { select: { id: true }, take: 1 } },
    });
    if (media?.ownerId !== senderId) throw forbidden();
    if (!KINDS.includes(media.kind)) throw invalid("mediaId", "WRONG_KIND");
    // То Accept паёми овозӣ нест (R-101).
    if (media.kind === "message-voice" && !canVoice(chat))
      throw appError(409, "VOICE_NOT_ALLOWED");
    if (media.state !== "PUBLISHED") throw appError(409, "MEDIA_NOT_READY");
    // Як файл як паём: вагарна Unsend-и яке файли дигареро мебардорад.
    if (media.messages.length) throw appError(409, "CONFLICT");
  }

  return {
    async send(input) {
      const { conversationId, senderId, clientMessageId } = input;
      if (typeof conversationId !== "string") throw invalid("conversationId");
      if (
        typeof clientMessageId !== "string" ||
        !clientMessageId ||
        clientMessageId.length > 200
      )
        throw invalid("clientMessageId");
      const [body, mediaId, card, replyToId] = [
        "body",
        "mediaId",
        "card",
        "replyToId",
      ].map((field) => input[field] ?? null);
      // Пурсиш ё чорабинӣ (R-172, R-176) танҳо меояд, бе матн ва файл.
      const poll = input.poll ? readPoll(input.poll) : null;
      const plan = input.plan ? readPlan(input.plan, now()) : null;
      const alone = poll ?? plan;
      if (body !== null || (mediaId === null && card === null && !alone))
        readBody(body);
      if (
        [mediaId, card, poll, plan].filter(Boolean).length > 1 ||
        (alone && body !== null)
      )
        throw invalid("card");
      return withTransaction(db, async (tx) => {
        await lockChat(tx, conversationId);
        const member = await readChat(tx, senderId, conversationId);
        if (!member) throw forbidden();
        // Такрори ҳамон паём баъди ҷавоби гумшуда (009-AC12).
        const same = await tx.message.findUnique({
          where: {
            conversationId_senderId_clientMessageId: {
              conversationId,
              senderId,
              clientMessageId,
            },
          },
          select: { id: true },
        });
        if (same) return { id: same.id, duplicate: true };
        const chat = await openChat(tx, conversationId, senderId);
        // Дар канал танҳо соҳиб менависад; emoji ва овоз ба ҳама мумкин аст (R-177).
        if (chat.isChannel && chat.adminId !== senderId) throw forbidden();
        if (mediaId !== null) await readFile(tx, senderId, mediaId, chat);
        const shared =
          card === null ? {} : await requireCard(tx, senderId, card);
        if (replyToId !== null) {
          const target =
            typeof replyToId === "string"
              ? await tx.message.findUnique({ where: { id: replyToId } })
              : null;
          if (
            target?.conversationId !== conversationId ||
            target.unsentAt ||
            target.event ||
            !canSee(chat, target.seq)
          )
            throw invalid("replyToId");
        }
        const message = await tx.message.create({
          data: {
            conversationId,
            senderId,
            clientMessageId,
            body,
            flagged: await flaggedFor(
              tx,
              chat,
              body ?? poll?.question ?? plan?.plan.title ?? null,
            ),
            mediaId,
            replyToId,
            vanish: chat.vanishing,
            createdAt: now(),
            ...(poll && { poll }),
            ...plan,
            ...shared,
          },
        });
        await tx.conversationParticipant.updateMany({
          where: { conversationId, accountId: senderId, acceptedAt: null },
          data: { acceptedAt: now() },
        });
        if (["POST", "REEL"].includes(shared.cardKind))
          await markShare(tx, senderId, shared.cardId);
        await tellOthers(tx, chat, {
          senderId,
          storyId: input.storyReply ? shared.cardId : null,
          at: now(),
          watching,
        });
        return { id: message.id, duplicate: false };
      });
    },
    async read(id, viewerId) {
      const row = await db.message.findUniqueOrThrow({
        where: { id },
        include: messageInclude,
      });
      const chat = await readChat(db, viewerId, row.conversationId);
      // Паёми таърихи ҳазфшуда ба ин шахс дигар намеравад.
      if (!chat || !canSee(chat, row.seq)) return null;
      return (await toMessages(db, viewerId, [row], chat.clearedSeq))[0];
    },
    async edit(id, viewerId, body) {
      readBody(body);
      await withTransaction(db, async (tx) => {
        const { chat, message } = await openMessage(tx, id, viewerId);
        if (message.senderId !== viewerId || message.body === null)
          throw forbidden();
        await openChat(tx, chat.id, viewerId);
        if (now() - message.createdAt > EDIT_MS)
          throw appError(409, "EDIT_EXPIRED");
        if (message.body === body) return;
        const flagged = await flaggedFor(tx, chat, body);
        await tx.message.update({
          where: { id },
          data: { body, flagged, editedAt: now() },
        });
        await touch(tx, id);
      });
    },
    async react(id, viewerId, emoji) {
      if (emoji !== null && !isEmoji(emoji)) throw invalid("emoji");
      await withTransaction(db, async (tx) => {
        const { chat } = await openMessage(tx, id, viewerId);
        await openChat(tx, chat.id, viewerId);
        const key = { messageId: id, accountId: viewerId };
        if (emoji === null) await tx.messageReaction.deleteMany({ where: key });
        else
          await tx.messageReaction.upsert({
            where: { messageId_accountId: key },
            create: { ...key, emoji },
            update: { emoji, createdAt: now() },
          });
        await touch(tx, id);
      });
    },
    // Калидҳои файлро медиҳад: он танҳо баъди commit нест мешавад.
    async unsend(id, viewerId) {
      return withTransaction(db, async (tx) => {
        const { chat, message } = await openMessage(tx, id, viewerId);
        if (message.senderId !== viewerId) throw forbidden();
        const keys = await erase(tx, message, now());
        for (const otherId of await othersOf(tx, chat, viewerId)) {
          const theirs = await readChat(tx, otherId, chat.id);
          if (!theirs.unread) await withdrawMessages(tx, otherId, chat.id);
        }
        return keys;
      });
    },
  };
}

// Ҳарду тараф чатро қабул кардаанд ё ҳамсуҳбат маро Follow мекунад. Дар гурӯҳ қабули худи ман кифоя аст.
export const canVoice = (chat) =>
  !chat.pending &&
  (chat.isGroup
    ? chat.leftSeq === null
    : Boolean(chat.otherAcceptedAt || chat.followedBy));
