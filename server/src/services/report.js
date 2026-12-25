import { invalid } from "../utils/errors.js";
import { openComment } from "./comment.js";
import { readPublication } from "./publication.js";

const REASONS = ["SPAM", "NUDITY", "HATE", "VIOLENCE", "FALSE_INFO", "OTHER"];
const authorOf = {
  POST: async (db, id, viewerId) =>
    (await readPublication(db, "post", id, viewerId)).authorId,
  COMMENT: async (db, id, viewerId) =>
    (await openComment(db, id, viewerId)).comment.authorId,
};

// Такрори ҳамон корбар сатри дуюм намесозад ва ҳамон ҷавобро мегирад.
export async function createReport(db, reporterId, { kind, targetId, reason }) {
  if (!Object.hasOwn(authorOf, String(kind))) throw invalid("kind");
  if (!REASONS.includes(reason)) throw invalid("reason");
  if (typeof targetId !== "string") throw invalid("targetId");
  if ((await authorOf[kind](db, targetId, reporterId)) === reporterId)
    throw invalid("targetId", "OWN");
  await db.report.createMany({
    data: [{ reporterId, kind, targetId, reason }],
    skipDuplicates: true,
  });
  return { kind, targetId, reported: true };
}
