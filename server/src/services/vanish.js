import { withTransaction } from "../db/transaction.js";
import { appError, forbidden, invalid } from "../utils/errors.js";
import { lockChat, readChat } from "./chatRows.js";
import { addEvent, erase, messageInclude } from "./message.js";
import { withdrawMessages } from "./notify.js";

const UNSEEN_MS = 24 * 60 * 60_000;
const BATCH = 100;

// Танҳо чати дунафара, ки ҳар ду тараф қабул кардаанд (R-171).
export const mayVanish = (chat) =>
  !chat.isGroup &&
  chat.folder === "CHATS" &&
  !chat.blocked &&
  !chat.blockedByOther &&
  Boolean(chat.otherAcceptedAt || chat.followedBy);

// ID-и сатри хурди чат ё null, агар реҷа аллакай ҳамин бошад.
export async function setVanishing(db, id, viewerId, on, now = new Date()) {
  if (typeof on !== "boolean") throw invalid("on");
  return withTransaction(db, async (tx) => {
    await lockChat(tx, id);
    const chat = await readChat(tx, viewerId, id);
    if (!chat) throw forbidden();
    if (chat.vanishing === on) return null;
    if (!mayVanish(chat)) throw appError(409, "VANISH_NOT_ALLOWED");
    await tx.conversation.update({ where: { id }, data: { vanishing: on } });
    const row = await addEvent(tx, {
      conversationId: id,
      senderId: viewerId,
      event: { kind: on ? "vanishOn" : "vanishOff" },
      at: now,
    });
    return row.id;
  });
}

// Дидашуда: вақте гиранда чатро баст. Нодида: баъди 24 соат. Мазмун барои ҳар ду нест мешавад.
export async function sweepVanished(
  db,
  { now = new Date(), watching = () => false } = {},
) {
  const old = new Date(now.getTime() - UNSEEN_MS);
  const rows = await db.$queryRaw`
    SELECT m."id", m."conversationId", p."accountId",
      (p."seenSeq" >= m."seq") AS "seen"
    FROM "Message" m
    JOIN "ConversationParticipant" p
      ON p."conversationId" = m."conversationId" AND p."accountId" <> m."senderId"
    WHERE m."vanish" AND m."unsentAt" IS NULL
      AND (p."seenSeq" >= m."seq" OR m."createdAt" <= ${old})
    ORDER BY m."seq" LIMIT ${BATCH}`;
  const result = { ids: [], keys: [] };
  for (const { id, conversationId, accountId, seen } of rows) {
    if (seen && watching(accountId, conversationId)) continue;
    const keys = await withTransaction(db, async (tx) => {
      await lockChat(tx, conversationId);
      const message = await tx.message.findUnique({
        where: { id },
        include: messageInclude,
      });
      if (!message || message.unsentAt) return null;
      const removed = await erase(tx, message, now);
      const theirs = await readChat(tx, accountId, conversationId);
      if (!theirs?.unread)
        await withdrawMessages(tx, accountId, conversationId);
      return removed;
    });
    if (!keys) continue;
    result.ids.push(id);
    result.keys.push(...keys);
  }
  return result;
}
