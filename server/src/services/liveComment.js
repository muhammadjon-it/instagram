import { lock } from "../db/lock.js";
import { withTransaction } from "../db/transaction.js";
import { appError, forbidden, invalid, tooMany } from "../utils/errors.js";
import { hasHiddenWord } from "./hiddenWords.js";
import { commentInclude, toComment } from "./live.js";
import { requireLive } from "./liveAccess.js";
import { isRestricted, notBlocked } from "./relations.js";

const MAX_LENGTH = 200;
const PAUSE = 1000; // як шарҳ дар як сония
const RECENT = 50;
const MAX_QUESTIONS = 3; // саволҳои беҷавоб аз як кас

export function createLiveCommentService(db, { now = () => new Date() } = {}) {
  return {
    // 50 шарҳи охирин, аз кӯҳна ба нав (015-AC12).
    async recent(liveId, viewerId) {
      const rows = await db.liveComment.findMany({
        where: {
          liveId,
          kind: "COMMENT",
          author: notBlocked(viewerId),
          OR: [{ hidden: false }, { authorId: viewerId }],
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: RECENT,
        include: commentInclude,
      });
      return rows.reverse().map(toComment);
    },
    questions: async (liveId, hostId) =>
      (
        await db.liveComment.findMany({
          where: {
            liveId,
            kind: "QUESTION",
            hidden: false,
            author: notBlocked(hostId),
          },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          take: 100,
          include: commentInclude,
        })
      ).map((row) => ({
        ...toComment(row),
        answered: Boolean(row.answeredAt),
      })),

    // hidden: Restrict ё Hidden Words-и пахшкунанда, нависанда хабар намеёбад (015-AC13).
    async add(liveId, authorId, { body, kind = "COMMENT" }) {
      if (!["COMMENT", "QUESTION"].includes(kind)) throw invalid("kind");
      if (
        typeof body !== "string" ||
        !body.isWellFormed() ||
        body.includes("\0")
      )
        throw invalid("body");
      const text = body.normalize("NFC").replace(/\s+/g, " ").trim();
      if (!text) throw invalid("body", "REQUIRED");
      if ([...text].length > MAX_LENGTH) throw invalid("body", "TOO_LONG");
      const live = await requireLive(db, liveId, authorId);
      if (live.status !== "LIVE") throw appError(409, "LIVE_ENDED");
      const isHost = live.ownerId === authorId;
      if (kind === "COMMENT" && live.commentsOff)
        throw appError(409, "COMMENTS_OFF");
      if (kind === "QUESTION" && isHost) throw forbidden();
      return withTransaction(db, async (tx) => {
        await lock(tx, `live-comment:${liveId}:${authorId}`);
        const last = await tx.liveComment.findFirst({
          where: { liveId, authorId },
          orderBy: { createdAt: "desc" },
          select: { createdAt: true },
        });
        if (last && now() - last.createdAt < PAUSE)
          throw tooMany("LIVE_TOO_FAST", 1);
        if (kind === "QUESTION") {
          const open = await tx.liveComment.count({
            where: { liveId, authorId, kind, answeredAt: null },
          });
          if (open >= MAX_QUESTIONS) throw appError(409, "LIVE_QUESTION_LIMIT");
        }
        const hidden =
          !isHost &&
          ((await isRestricted(tx, live.ownerId, authorId)) ||
            (await hasHiddenWord(tx, live.ownerId, text)));
        const row = await tx.liveComment.create({
          data: {
            liveId,
            authorId,
            kind,
            body: text,
            hidden,
            createdAt: now(),
          },
          include: commentInclude,
        });
        return { comment: toComment(row), hidden, hostId: live.ownerId };
      });
    },

    // Пахшкунанда ҳар шарҳро, дигарон танҳо шарҳи худро (015-AC14).
    async remove(liveId, commentId, actorId) {
      const live = await requireLive(db, liveId, actorId);
      const { count } = await db.liveComment.deleteMany({
        where: {
          id: commentId,
          liveId,
          ...(live.ownerId !== actorId && { authorId: actorId }),
        },
      });
      if (!count) throw forbidden();
      await db.live.updateMany({
        where: { id: liveId, pinnedCommentId: commentId },
        data: { pinnedCommentId: null },
      });
      await db.live.updateMany({
        where: { id: liveId, shownQuestionId: commentId },
        data: { shownQuestionId: null },
      });
    },
  };
}
