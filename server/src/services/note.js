import { withTransaction } from "../db/transaction.js";
import { forbidden, invalid } from "../utils/errors.js";
import { readRequired } from "./caption.js";
import { createConversationService } from "./conversation.js";
import { DAY_MS } from "./publication.js";
import { notBlocked } from "./relations.js";

export const MAX_NOTE = 60;
const LIMIT = 100;
const AUDIENCES = ["FRIENDS", "CLOSE_FRIENDS"];

// Ягона қоидаи «Дӯстон» ва Close Friends барои Note ва Instant (R-115, R-136).
// FRIENDS: ҳар ду ба ҳамдигар обунаанд.
export const audienceRule = (viewerId) => ({
  account: notBlocked(viewerId),
  OR: [
    {
      audience: "FRIENDS",
      account: {
        followers: { some: { followerId: viewerId, status: "ACCEPTED" } },
        following: { some: { followingId: viewerId, status: "ACCEPTED" } },
      },
    },
    {
      audience: "CLOSE_FRIENDS",
      account: { closeFriends: { some: { friendId: viewerId } } },
    },
  ],
});
// 24 соат ҳангоми хондан санҷида мешавад, пас сервери хомӯш онро дароз намекунад.
export const visibleNotes = (viewerId) => ({
  expiresAt: { gt: new Date() },
  accountId: { not: viewerId },
  ...audienceRule(viewerId),
});

const toNote = ({ id, body, audience, createdAt, expiresAt }) => ({
  id,
  body,
  audience,
  createdAt,
  expiresAt,
});
const ownNote = (accountId) => ({ accountId, expiresAt: { gt: new Date() } });

// Note-и як профил барои бинанда. null: нест ё барои ӯ нест, фарқашро ҷавоб намегӯяд.
export async function readNote(db, accountId, viewerId) {
  const row = await db.note.findFirst({
    where:
      accountId === viewerId
        ? ownNote(accountId)
        : { AND: [{ accountId }, visibleNotes(viewerId)] },
  });
  return row && toNote(row);
}

export function createNoteService(db) {
  return {
    async list(viewerId) {
      const [own, rows] = await Promise.all([
        readNote(db, viewerId, viewerId),
        db.note.findMany({
          where: visibleNotes(viewerId),
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          take: LIMIT,
          include: { account: { include: { profile: true } } },
        }),
      ]);
      return {
        own,
        notes: rows.map((row) => ({
          ...toNote(row),
          author: {
            id: row.account.id,
            username: row.account.username,
            displayName: row.account.profile?.displayName ?? null,
            avatarMediaId: row.account.profile?.avatarMediaId ?? null,
          },
        })),
      };
    },
    // Note-и нав пешинаро иваз мекунад. id-и нав: ҷавоб ба Note-и кӯҳна ба нав намеравад.
    async save(accountId, input) {
      const body = readRequired(input.body, "body", MAX_NOTE).replace(
        /\s*\n\s*/g,
        " ",
      );
      if (!AUDIENCES.includes(input.audience)) throw invalid("audience");
      const createdAt = new Date();
      const row = await withTransaction(db, async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "Account" WHERE "id" = ${accountId} FOR NO KEY UPDATE`;
        await tx.note.deleteMany({ where: { accountId } });
        return tx.note.create({
          data: {
            accountId,
            body,
            audience: input.audience,
            createdAt,
            expiresAt: new Date(createdAt.getTime() + DAY_MS),
          },
        });
      });
      return toNote(row);
    },
    async remove(accountId) {
      await db.note.deleteMany({ where: { accountId } });
      return { note: null };
    },
    // messages: createMessageService аз 009. Ҷавоб: { id, duplicate }.
    async reply(id, senderId, { body, clientMessageId }, messages) {
      const text = readRequired(body, "body", 1000);
      const note = await db.note.findFirst({
        where: { AND: [{ id }, visibleNotes(senderId)] },
      });
      if (!note) throw forbidden();
      const conversation = await createConversationService(db).open(
        senderId,
        note.accountId,
      );
      return messages.send({
        conversationId: conversation.id,
        senderId,
        clientMessageId,
        body: text,
      });
    },
  };
}
