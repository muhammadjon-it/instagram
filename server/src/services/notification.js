import { forbidden, invalid } from "../utils/errors.js";
import { viewablePosts } from "./access.js";
import { afterCursor, toCursor } from "./cursor.js";
import { toMedia } from "./publication.js";
import { notBlocked } from "./relations.js";
import { viewableLives } from "./liveAccess.js";
import { activeStories } from "./storyAccess.js";

const PAGE = 20;
const FILTERS = ["all", "following"];

// Дастрасӣ ҳангоми хондан санҷида мешавад, пас Block ва хомӯшкунии ҳисоб дарҳол таъсир мекунанд (D3).
const visible = (recipientId) => ({
  recipientId,
  active: true,
  actor: notBlocked(recipientId),
  // Огоҳиномаи Story-и дастнорас ё муҳлатгузашта дар рӯйхат ва шумора нест (008-AC54).
  OR: [
    { storyId: null },
    { story: { authorId: recipientId } },
    { story: activeStories(recipientId) },
  ],
  // Эфири хусусӣ баъди аз Close Friends баромадан дар рӯйхат намемонад (R-138).
  AND: { OR: [{ liveId: null }, { live: viewableLives(recipientId) }] },
});

export const countUnread = (db, accountId) =>
  db.notification.count({ where: { ...visible(accountId), readAt: null } });

export function createNotificationService(db) {
  return {
    async list(viewerId, { filter = "all", cursor }) {
      if (!FILTERS.includes(filter)) throw invalid("filter");
      const rows = await db.notification.findMany({
        where: {
          AND: [
            visible(viewerId),
            filter === "following"
              ? {
                  actor: {
                    followers: {
                      some: { followerId: viewerId, status: "ACCEPTED" },
                    },
                  },
                }
              : {},
            afterCursor(cursor),
          ],
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: PAGE + 1,
        include: {
          actor: {
            select: {
              id: true,
              username: true,
              visibility: true,
              profile: { select: { displayName: true, avatarMediaId: true } },
              followers: {
                where: { followerId: viewerId },
                select: { status: true },
              },
            },
          },
          comment: { select: { body: true, state: true, hidden: true } },
          story: {
            select: {
              id: true,
              media: true,
              author: { select: { username: true } },
            },
          },
        },
      });
      const page = rows.slice(0, PAGE);
      const posts = await db.post.findMany({
        where: {
          AND: [
            { id: { in: page.map((row) => row.postId).filter(Boolean) } },
            { state: "PUBLISHED" },
            viewablePosts(viewerId),
          ],
        },
        select: {
          id: true,
          commentsOff: true,
          media: { orderBy: { position: "asc" }, take: 1 },
        },
      });
      const timers = await db.storyElement.findMany({
        where: {
          kind: "COUNTDOWN",
          id: {
            in: page
              .filter((row) => row.kind === "COUNTDOWN")
              .map((row) => row.targetKey),
          },
        },
        select: { id: true, data: true },
      });
      // targetKey-и чорабинӣ: чат:паём (R-176)
      const events = page
        .filter((row) => row.kind === "CHAT_EVENT")
        .map((row) => row.targetKey.split(":"));
      const plans = events.length
        ? await db.message.findMany({
            where: { id: { in: events.map(([, id]) => id) } },
            select: { id: true, plan: true },
          })
        : [];
      return {
        notifications: page.map((row) => {
          const { actor, comment, story } = row;
          const post = posts.find(({ id }) => id === row.postId);
          return {
            id: row.id,
            kind: row.kind,
            actor: {
              id: actor.id,
              username: actor.username,
              displayName: actor.profile?.displayName ?? null,
              avatarMediaId: actor.profile?.avatarMediaId ?? null,
              visibility: actor.visibility,
              followStatus: actor.followers[0]?.status ?? null,
            },
            post: post
              ? { id: post.id, media: post.media.map(toMedia)[0] ?? null }
              : null,
            story: story && {
              id: story.id,
              username: story.author.username,
              media: story.media && toMedia(story.media),
            },
            liveId: row.liveId,
            // targetKey: навъ:ID:сабаб (043-AC8)
            removed:
              row.kind === "CONTENT_REMOVED"
                ? {
                    kind: row.targetKey.split(":")[0],
                    reason: row.targetKey.split(":")[2],
                  }
                : null,
            available: !row.postId || Boolean(post),
            text:
              post &&
              !post.commentsOff &&
              comment?.state === "VISIBLE" &&
              !comment.hidden
                ? comment.body
                : (timers.find(({ id }) => id === row.targetKey)?.data.name ??
                  plans.find(({ id }) => row.targetKey.endsWith(`:${id}`))?.plan
                    ?.title ??
                  null),
            conversationId: ["MESSAGE", "STORY_REPLY"].includes(row.kind)
              ? row.targetKey
              : row.kind === "CHAT_EVENT"
                ? row.targetKey.split(":")[0]
                : null,
            collectionId:
              row.kind === "COLLECTION_INVITE" ? row.targetKey : null,
            createdAt: row.createdAt,
            read: Boolean(row.readAt),
          };
        }),
        nextCursor:
          rows.length > PAGE ? toCursor(page.at(-1), page.at(-1).id) : null,
      };
    },
    async read(viewerId, id) {
      const own = await db.notification.findFirst({
        where: { id, recipientId: viewerId },
        select: { id: true },
      });
      if (!own) throw forbidden();
      await db.notification.updateMany({
        where: { id, readAt: null },
        data: { readAt: new Date() },
      });
      return { unread: await countUnread(db, viewerId) };
    },
    async readAll(viewerId) {
      await db.notification.updateMany({
        where: { recipientId: viewerId, readAt: null },
        data: { readAt: new Date() },
      });
      return { unread: await countUnread(db, viewerId) };
    },
  };
}
