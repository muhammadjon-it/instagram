import { withTransaction } from "../db/transaction.js";
import { appError, forbidden, invalid } from "../utils/errors.js";
import { readRequired, readText } from "./caption.js";
import { afterCursor, beforeCursor, toCursor } from "./cursor.js";
import { hasHiddenWord } from "./hiddenWords.js";
import { notify, notifyComment, notifyEdited, withdraw } from "./notify.js";
import { lockOwn } from "./post.js";
import { readPublication } from "./publication.js";
import { isRestricted, notBlocked } from "./relations.js";
import { STICKERS } from "./storyElements.js";

const PAGE = 20;
const MAX_LENGTH = 2200;
const EDIT_MS = 15 * 60_000;
const MAX_PINS = 3;

const include = {
  author: {
    select: {
      id: true,
      username: true,
      profile: { select: { displayName: true, avatarMediaId: true } },
    },
  },
};

// Шарҳҳое, ки бинанда мебинад. Шарҳи дар интизорӣ ё бо Hidden Words танҳо барои нависанда ва муаллифи пост аст.
const listed = (post, viewerId) => ({
  author: notBlocked(viewerId),
  state: { not: "HIDDEN" },
  ...(post.authorId === viewerId
    ? {}
    : {
        OR: [{ state: "VISIBLE", hidden: false }, { authorId: viewerId }],
      }),
});

// Пости дастнорас ё шарҳҳои хомӯш: на хондан ва на навиштан.
async function openPost(db, postId, viewerId) {
  const post = await readPublication(db, postId, viewerId);
  if (post.commentsOff) throw appError(403, "COMMENTS_OFF");
  return post;
}

// Шарҳи намоён, ҷавоб бошад бо шарҳи асосии намоён.
export async function openComment(db, id, viewerId) {
  const found = await db.comment.findUnique({
    where: { id },
    select: { postId: true },
  });
  if (!found) throw forbidden();
  const post = await openPost(db, found.postId, viewerId);
  const seen = listed(post, viewerId);
  const comment = await db.comment.findFirst({
    where: {
      AND: [{ id }, seen, { OR: [{ parentId: null }, { parent: seen }] }],
    },
  });
  if (!comment) throw forbidden();
  return { post, comment };
}

async function toComments(db, post, viewerId, rows) {
  if (!rows.length) return [];
  const ids = rows.map((row) => row.id);
  const isAuthor = post.authorId === viewerId;
  const replies = (where) =>
    db.comment.groupBy({
      by: ["parentId"],
      where: { parentId: { in: ids }, author: notBlocked(viewerId), ...where },
      _count: { _all: true },
    });
  const [likes, own, shown, waiting] = await Promise.all([
    db.commentLike.groupBy({
      by: ["commentId"],
      where: { commentId: { in: ids }, account: notBlocked(viewerId) },
      _count: { _all: true },
    }),
    db.commentLike.findMany({
      where: { commentId: { in: ids }, accountId: viewerId },
      select: { commentId: true },
    }),
    replies({
      OR: [
        { state: "VISIBLE", ...(isAuthor ? {} : { hidden: false }) },
        { authorId: viewerId, state: { not: "HIDDEN" } },
      ],
    }),
    isAuthor ? replies({ state: "PENDING" }) : [],
  ]);
  const number = (list, key, id) =>
    list.find((row) => row[key] === id)?._count._all ?? 0;
  return rows.map((row) => ({
    id: row.id,
    postId: row.postId,
    parentId: row.parentId,
    author: {
      id: row.author.id,
      username: row.author.username,
      displayName: row.author.profile?.displayName ?? null,
      avatarMediaId: row.author.profile?.avatarMediaId ?? null,
    },
    body: row.body,
    sticker: row.sticker,
    createdAt: row.createdAt,
    edited: Boolean(row.editedAt),
    pinned: Boolean(row.pinnedAt),
    likeCount: number(likes, "commentId", row.id),
    liked: own.some((like) => like.commentId === row.id),
    replyCount: number(shown, "parentId", row.id),
    canDelete: isAuthor || row.authorId === viewerId,
    // Танҳо ба муаллифи пост: нависанда аз Restrict ва Hidden Words хабар намеёбад.
    ...(isAuthor
      ? {
          hidden: row.hidden,
          pending: row.state === "PENDING",
          pendingReplyCount: number(waiting, "parentId", row.id),
        }
      : {}),
  }));
}

export function createCommentService(db) {
  const one = async (tx, post, viewerId, id) =>
    (
      await toComments(tx, post, viewerId, [
        await tx.comment.findUnique({ where: { id }, include }),
      ])
    )[0];
  const page = async (post, viewerId, rows) => ({
    comments: await toComments(db, post, viewerId, rows.slice(0, PAGE)),
    nextCursor:
      rows.length > PAGE ? toCursor(rows[PAGE - 1], rows[PAGE - 1].id) : null,
  });
  return {
    // Маҳкамшудаҳо танҳо дар саҳифаи аввал ва берун аз рӯйхат меоянд, пас такрор намешаванд.
    async list(postId, viewerId, cursor) {
      const post = await openPost(db, postId, viewerId);
      const where = { postId, parentId: null, ...listed(post, viewerId) };
      const pinned = cursor
        ? []
        : await db.comment.findMany({
            where: { ...where, pinnedAt: { not: null } },
            orderBy: [{ pinnedAt: "desc" }, { id: "desc" }],
            include,
          });
      const rows = await db.comment.findMany({
        where: { AND: [where, { pinnedAt: null }, afterCursor(cursor)] },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: PAGE + 1,
        include,
      });
      return {
        pinned: await toComments(db, post, viewerId, pinned),
        ...(await page(post, viewerId, rows)),
      };
    },
    // Ҷавобҳо аз кӯҳна ба нав.
    async replies(parentId, viewerId, cursor) {
      const { post } = await openComment(db, parentId, viewerId);
      const rows = await db.comment.findMany({
        where: {
          AND: [{ parentId }, listed(post, viewerId), beforeCursor(cursor)],
        },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        take: PAGE + 1,
        include,
      });
      return page(post, viewerId, rows);
    },
    async create(authorId, input) {
      if (typeof input.postId !== "string") throw invalid("postId");
      const { sticker = null } = input;
      if (sticker !== null && !STICKERS.includes(sticker))
        throw appError(409, "STICKER_UNAVAILABLE");
      // Матн танҳо бо стикер холӣ буда метавонад (018-AC16).
      const body = sticker
        ? (readText(input.body ?? "", "body", MAX_LENGTH)?.trim() ?? "")
        : readRequired(input.body, "body", MAX_LENGTH);
      const post = await openPost(db, input.postId, authorId);
      if (!post.canComment) throw appError(403, "COMMENTS_LIMITED");
      let parentId = null;
      if (input.parentId !== undefined && input.parentId !== null) {
        const { comment } = await openComment(
          db,
          String(input.parentId),
          authorId,
        );
        if (comment.postId !== post.id) throw forbidden();
        // Ҷавоб ба ҷавоб низ зери шарҳи асосӣ меистад.
        parentId = comment.parentId ?? comment.id;
      }
      const { id } = await withTransaction(db, async (tx) => {
        const comment = await tx.comment.create({
          data: {
            postId: post.id,
            authorId,
            parentId,
            body,
            sticker,
            state: (await isRestricted(tx, post.authorId, authorId))
              ? "PENDING"
              : "VISIBLE",
            hidden:
              authorId !== post.authorId &&
              (await hasHiddenWord(tx, post.authorId, body)),
          },
        });
        // Шарҳи дар интизорӣ то иҷозат (007-AC14) ва шарҳи пинҳон ба ҳеҷ кас хабар намедиҳанд.
        if (comment.state === "VISIBLE" && !comment.hidden)
          await notifyComment(tx, post, comment);
        return comment;
      });
      return one(db, post, authorId, id);
    },
    // Нависанда шарҳи худро ҳамеша, муаллифи пост ҳар шарҳи зери пости худро нест мекунад. Ҷавобҳо бо он мераванд.
    async remove(id, viewerId) {
      const { count } = await db.comment.deleteMany({
        where: {
          id,
          OR: [{ authorId: viewerId }, { post: { authorId: viewerId } }],
        },
      });
      if (!count) throw forbidden();
      return { id };
    },
    async like(id, accountId) {
      const { post, comment } = await openComment(db, id, accountId);
      await withTransaction(db, async (tx) => {
        const { count } = await tx.commentLike.createMany({
          data: [{ commentId: id, accountId }],
          skipDuplicates: true,
        });
        if (count)
          await notify(tx, comment.authorId, {
            kind: "COMMENT_LIKE",
            actorId: accountId,
            postId: post.id,
            commentId: id,
          });
      });
      const { likeCount } = await one(db, post, accountId, id);
      return { id, liked: true, likeCount };
    },
    async unlike(id, accountId) {
      await withTransaction(db, async (tx) => {
        await tx.commentLike.deleteMany({
          where: { commentId: id, accountId },
        });
        await withdraw(tx, {
          kind: "COMMENT_LIKE",
          actorId: accountId,
          commentId: id,
        });
      });
      return { id, liked: false };
    },
    // 15 дақиқаи аввал. Матни нав аз Restrict ва Hidden Words аз нав мегузарад, лайк ва ҷавобҳо мемонанд (R-195).
    async edit(id, authorId, input) {
      const { post, comment } = await openComment(db, id, authorId);
      if (comment.authorId !== authorId) throw forbidden();
      const body = comment.sticker
        ? (readText(input.body ?? "", "body", MAX_LENGTH)?.trim() ?? "")
        : readRequired(input.body, "body", MAX_LENGTH);
      await withTransaction(db, async (tx) => {
        if (Date.now() - comment.createdAt.getTime() > EDIT_MS)
          throw appError(409, "COMMENT_TIME_OVER");
        const pending = await isRestricted(tx, post.authorId, authorId);
        const saved = await tx.comment.update({
          where: { id },
          data: {
            body,
            editedAt: new Date(),
            hidden:
              authorId !== post.authorId &&
              (await hasHiddenWord(tx, post.authorId, body)),
            ...(pending && { state: "PENDING", pinnedAt: null }),
          },
        });
        // Танҳо номҳои нав хабар мегиранд, муаллифи пост аллакай хабар дорад.
        if (saved.state === "VISIBLE" && !saved.hidden)
          await notifyEdited(tx, post, saved, comment.body);
      });
      return one(db, post, authorId, id);
    },
    // { pinned } ё { approved: true }, танҳо муаллифи пост. { body }: таҳрири нависанда.
    async manage(id, viewerId, input) {
      if ("body" in input) return this.edit(id, viewerId, input);
      const [[field, value] = [], ...rest] = Object.entries(input);
      const known =
        !rest.length &&
        ((field === "pinned" && typeof value === "boolean") ||
          (field === "approved" && value === true));
      return withTransaction(db, async (tx) => {
        const found = await tx.comment.findUnique({
          where: { id },
          select: { postId: true },
        });
        if (!found) throw forbidden();
        // Қулфи пост намегузорад, ки ду пахши ҳамзамон аз ҳад гузаранд.
        await lockOwn(tx, viewerId, found.postId);
        if (!known) throw invalid("comment");
        const { post, comment } = await openComment(tx, id, viewerId);
        if (field === "approved") {
          const { count } = await tx.comment.updateMany({
            where: { id, state: "PENDING" },
            data: { state: "VISIBLE" },
          });
          // Худи муаллиф иҷозат дод, пас ба ӯ хабар лозим нест.
          if (count && !comment.hidden)
            await notifyComment(tx, post, comment, [viewerId]);
        } else if (value !== Boolean(comment.pinnedAt)) {
          if (value) await checkPin(tx, comment, viewerId);
          await tx.comment.update({
            where: { id },
            data: { pinnedAt: value ? new Date() : null },
          });
        }
        return one(tx, post, viewerId, id);
      });
    },
  };
}

async function checkPin(tx, comment, viewerId) {
  if (comment.parentId || comment.state !== "VISIBLE") throw invalid("pinned");
  const count = await tx.comment.count({
    where: {
      postId: comment.postId,
      pinnedAt: { not: null },
      author: notBlocked(viewerId),
    },
  });
  if (count >= MAX_PINS) throw appError(409, "COMMENT_PIN_LIMIT");
}
