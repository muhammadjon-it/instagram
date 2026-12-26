import { withTransaction } from "../db/transaction.js";
import { appError, forbidden, invalid } from "../utils/errors.js";
import { readRequired, readText } from "./caption.js";
import { createConversationService } from "./conversation.js";
import { readFilter } from "./hiddenWords.js";
import { requireList } from "./peopleLists.js";
import { DAY_MS } from "./publication.js";
import { notBlocked } from "./relations.js";

export const MAX_NOTE = 60;
const LIMIT = 100;
const AUDIENCES = ["FRIENDS", "CLOSE_FRIENDS", "LIST"];
const MAX_PLACE = 60;
const MAX_COMMENT = 200;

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
    {
      audience: "LIST",
      list: { members: { some: { accountId: viewerId } } },
    },
  ],
});
// 24 соат ҳангоми хондан санҷида мешавад, пас сервери хомӯш онро дароз намекунад.
export const visibleNotes = (viewerId) => ({
  expiresAt: { gt: new Date() },
  accountId: { not: viewerId },
  ...audienceRule(viewerId),
});

const toNote = (
  { id, accountId, body, audience, place, commentsOn, createdAt, expiresAt },
  viewerId,
) => ({
  id,
  body,
  // Рӯйхати худӣ танҳо ба соҳиб маълум аст (R-179).
  audience:
    audience === "LIST" && accountId !== viewerId ? "FRIENDS" : audience,
  place,
  commentsOn,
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
  return row && toNote(row, viewerId);
}

const authorOf = ({ account }) => ({
  id: account.id,
  username: account.username,
  displayName: account.profile?.displayName ?? null,
  avatarMediaId: account.profile?.avatarMediaId ?? null,
});

export function createNoteService(db) {
  // Шарҳро ҳамон аудиторияи Note мебинад, агар соҳиб иҷозат дода бошад (R-178).
  async function requireOpen(id, viewerId) {
    const note = await db.note.findFirst({
      where: {
        AND: [
          { id, commentsOn: true },
          { OR: [ownNote(viewerId), visibleNotes(viewerId)] },
        ],
      },
    });
    if (!note) throw forbidden();
    return note;
  }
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
          ...toNote(row, viewerId),
          author: authorOf(row),
        })),
      };
    },
    // Note-и нав пешинаро иваз мекунад. id-и нав: ҷавоб ба Note-и кӯҳна ба нав намеравад.
    async save(accountId, input) {
      const body = readRequired(input.body, "body", MAX_NOTE).replace(
        /\s*\n\s*/g,
        " ",
      );
      const { audience, listId = null, commentsOn = false } = input;
      if (!AUDIENCES.includes(audience)) throw invalid("audience");
      if (typeof commentsOn !== "boolean") throw invalid("commentsOn");
      const place = input.place
        ? (readText(input.place, "place", MAX_PLACE)?.trim() ?? null)
        : null;
      const createdAt = new Date();
      const row = await withTransaction(db, async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "Account" WHERE "id" = ${accountId} FOR NO KEY UPDATE`;
        const list =
          audience === "LIST" ? await requireList(tx, accountId, listId) : null;
        await tx.note.deleteMany({ where: { accountId } });
        return tx.note.create({
          data: {
            accountId,
            body,
            audience,
            listId: list,
            place,
            commentsOn,
            createdAt,
            expiresAt: new Date(createdAt.getTime() + DAY_MS),
          },
        });
      });
      return toNote(row, accountId);
    },
    async remove(accountId) {
      await db.note.deleteMany({ where: { accountId } });
      return { note: null };
    },
    async comments(id, viewerId) {
      const note = await requireOpen(id, viewerId);
      const rows = await db.noteComment.findMany({
        where: {
          noteId: id,
          account: notBlocked(viewerId),
          // Шарҳи Restrict-шуда танҳо барои нависандааш, мисли пост (R-123).
          OR: [
            { accountId: viewerId },
            {
              account: {
                restrictedBy: {
                  none: { ownerId: note.accountId, restricted: true },
                },
              },
            },
          ],
        },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        take: LIMIT,
        include: { account: { include: { profile: true } } },
      });
      const isHidden = await readFilter(db, note.accountId);
      const shown = rows.filter(
        (row) => row.accountId === viewerId || !isHidden(row.body),
      );
      return {
        comments: shown.map((row) => ({
          id: row.id,
          body: row.body,
          createdAt: row.createdAt,
          author: authorOf(row),
          canDelete: [row.accountId, note.accountId].includes(viewerId),
        })),
      };
    },
    async comment(id, accountId, input) {
      const body = readRequired(input.body, "body", MAX_COMMENT);
      await requireOpen(id, accountId);
      if ((await db.noteComment.count({ where: { noteId: id } })) >= LIMIT)
        throw appError(409, "NOTE_COMMENT_LIMIT");
      await db.noteComment.create({ data: { noteId: id, accountId, body } });
      return this.comments(id, accountId);
    },
    // Соҳиби Note ё худи нависанда.
    async removeComment(commentId, accountId) {
      const { count } = await db.noteComment.deleteMany({
        where: {
          id: commentId,
          OR: [{ accountId }, { note: { accountId } }],
        },
      });
      if (!count) throw forbidden();
      return { id: commentId };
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
