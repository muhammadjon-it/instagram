import { forbidden, invalid } from "../utils/errors.js";
import { readChat } from "./chatRows.js";
import { openComment } from "./comment.js";
import { canSee } from "./message.js";
import { readPublication } from "./publication.js";

const REASONS = ["SPAM", "NUDITY", "HATE", "VIOLENCE", "FALSE_INFO", "OTHER"];
const authorOf = {
  POST: async (db, id, viewerId) =>
    (await readPublication(db, id, viewerId)).authorId,
  COMMENT: async (db, id, viewerId) =>
    (await openComment(db, id, viewerId)).comment.authorId,
  MESSAGE: async (db, id, viewerId) =>
    (await openMessage(db, id, viewerId)).senderId,
};

async function openMessage(db, id, viewerId) {
  const message = await db.message.findUnique({ where: { id } });
  const chat =
    message && (await readChat(db, viewerId, message.conversationId));
  if (!chat || message.unsentAt || message.event || !canSee(chat, message.seq))
    throw forbidden();
  return message;
}
// Нусха барои баррасӣ: баъди Unsend низ мемонад (009-AC33).
async function snapshotOf(db, kind, id, viewerId) {
  if (kind !== "MESSAGE") return undefined;
  const {
    conversationId,
    senderId,
    body,
    mediaId,
    cardKind,
    cardId,
    poll,
    plan,
    createdAt,
  } = await openMessage(db, id, viewerId);
  return {
    conversationId,
    senderId,
    body,
    mediaId,
    cardKind,
    cardId,
    poll,
    plan,
    createdAt: createdAt.toISOString(),
  };
}

// Такрори ҳамон корбар сатри дуюм намесозад ва ҳамон ҷавобро мегирад.
export async function createReport(db, reporterId, { kind, targetId, reason }) {
  if (!Object.hasOwn(authorOf, String(kind))) throw invalid("kind");
  if (!REASONS.includes(reason)) throw invalid("reason");
  if (typeof targetId !== "string") throw invalid("targetId");
  if ((await authorOf[kind](db, targetId, reporterId)) === reporterId)
    throw invalid("targetId", "OWN");
  const snapshot = await snapshotOf(db, kind, targetId, reporterId);
  await db.report.createMany({
    data: [{ reporterId, kind, targetId, reason, snapshot }],
    skipDuplicates: true,
  });
  return { kind, targetId, reported: true };
}
