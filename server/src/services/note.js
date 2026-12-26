import { withTransaction } from "../db/transaction.js";
import { forbidden, invalid } from "../utils/errors.js";
import {
  audioInclude,
  requireAudio,
  toAudio,
  usableAudio,
} from "./audioAccess.js";
import { readRequired, readText } from "./caption.js";
import { createConversationService } from "./conversation.js";
import { readPlace } from "./postDetails.js";
import { DAY_MS } from "./publication.js";
import { notBlocked } from "./relations.js";
import { STICKERS } from "./storyElements.js";

export const MAX_NOTE = 60;
const LIMIT = 100;
const AUDIENCES = ["FRIENDS", "CLOSE_FRIENDS"];
// Рангҳои ҳубоб: client/src/features/notes/NoteContent.tsx
const COLORS = ["sunset", "berry", "ocean", "forest", "night"];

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

const toNote = (row, audio) => ({
  id: row.id,
  body: row.body,
  audience: row.audience,
  audio: audio ? toAudio(audio) : null,
  place: row.place,
  sticker: row.sticker,
  color: row.color,
  createdAt: row.createdAt,
  expiresAt: row.expiresAt,
});
// Садои Reel-е, ки бинанда намебинад, дар Note низ намебарояд.
async function audiosOf(db, viewerId, rows) {
  const ids = rows.map((row) => row.audioId).filter(Boolean);
  if (!ids.length) return new Map();
  const found = await db.audio.findMany({
    where: { AND: [{ id: { in: ids } }, usableAudio(viewerId)] },
    include: audioInclude,
  });
  return new Map(found.map((audio) => [audio.id, audio]));
}
const oneOf = (value, list, field) => {
  if (value === undefined || value === null) return null;
  if (!list.includes(value)) throw invalid(field);
  return value;
};
const ownNote = (accountId) => ({ accountId, expiresAt: { gt: new Date() } });

// Note-и як профил барои бинанда. null: нест ё барои ӯ нест, фарқашро ҷавоб намегӯяд.
export async function readNote(db, accountId, viewerId) {
  const row = await db.note.findFirst({
    where:
      accountId === viewerId
        ? ownNote(accountId)
        : { AND: [{ accountId }, visibleNotes(viewerId)] },
  });
  if (!row) return null;
  return toNote(row, (await audiosOf(db, viewerId, [row])).get(row.audioId));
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
      const audios = await audiosOf(db, viewerId, rows);
      return {
        own,
        notes: rows.map((row) => ({
          ...toNote(row, audios.get(row.audioId)),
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
      if (!AUDIENCES.includes(input.audience)) throw invalid("audience");
      const place = readPlace(input.place);
      const sticker = oneOf(input.sticker, STICKERS, "sticker");
      const color = oneOf(input.color, COLORS, "color");
      const audio = input.audioId
        ? await requireAudio(db, accountId, input.audioId)
        : null;
      if (audio?.kind === "UPLOAD") throw invalid("audioId");
      // Бе матн танҳо вақте мумкин аст, ки чизи дигар бошад.
      const read = audio || place || sticker ? readText : readRequired;
      const body = (read(input.body ?? "", "body", MAX_NOTE) ?? "")
        .trim()
        .replace(/\s*\n\s*/g, " ");
      const createdAt = new Date();
      const row = await withTransaction(db, async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "Account" WHERE "id" = ${accountId} FOR NO KEY UPDATE`;
        await tx.note.deleteMany({ where: { accountId } });
        return tx.note.create({
          data: {
            accountId,
            body,
            audience: input.audience,
            audioId: audio?.id,
            place,
            sticker,
            color,
            createdAt,
            expiresAt: new Date(createdAt.getTime() + DAY_MS),
          },
        });
      });
      return toNote(row, audio);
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
