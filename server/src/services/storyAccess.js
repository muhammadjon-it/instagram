import { appError, forbidden } from "../utils/errors.js";
import { notBlocked } from "./relations.js";

// Ягона қоидаи «кӣ Story-ро мебинад» (ADR-0036). Ҳар рӯйхат, ҳалқа, файл ва амал аз ҳамин филтр мегузарад.
// 24 соат ҳангоми хондан санҷида мешавад, пас сервери хомӯш онро дароз намекунад.
export const isActive = (story) => story.expiresAt > new Date();

const openFor = (viewerId) => ({
  state: "PUBLISHED",
  author: {
    ...notBlocked(viewerId),
    OR: [
      { visibility: "PUBLIC" },
      { followers: { some: { followerId: viewerId, status: "ACCEPTED" } } },
    ],
    // Муаллиф Story-ро аз ин шахс пинҳон кардааст (R-163).
    storyHiddenFrom: { none: { targetId: viewerId } },
  },
  AND: {
    OR: [
      { audience: "ALL" },
      {
        audience: "CLOSE_FRIENDS",
        author: { closeFriends: { some: { friendId: viewerId } } },
      },
      {
        audience: "LIST",
        list: { members: { some: { accountId: viewerId } } },
      },
    ],
  },
});

// Story-и дигарон дар 24 соат. Story-и худи бинанда ин ҷо нест.
export const activeStories = (viewerId) => ({
  ...openFor(viewerId),
  authorId: { not: viewerId },
  expiresAt: { gt: new Date() },
});
// Дар Highlight Story баъди 24 соат низ кушода аст.
const highlighted = (viewerId) => ({
  ...openFor(viewerId),
  highlightItems: { some: {} },
});

// Ҳар Story-е, ки дар навор, пайванд ё Highlight кушода мешавад, ва ҳамаи Stories-и худи бинанда.
export const viewableStories = (viewerId) => ({
  OR: [{ authorId: viewerId }, activeStories(viewerId), highlighted(viewerId)],
});

// Барои пайванди мустақим: муаллиф ҳамеша, дигарон танҳо дар 24 соат.
export async function requireStory(db, id, viewerId, include) {
  const story = await db.story.findFirst({
    where: {
      AND: [{ id }, { OR: [{ authorId: viewerId }, activeStories(viewerId)] }],
    },
    ...(include && { include }),
  });
  if (!story) throw forbidden();
  return story;
}

// Барои тамошо, лайк ва ҷавоб: танҳо дигарон ва танҳо то анҷоми 24 соат (008-AC46).
export async function requireActive(db, id, viewerId) {
  const story = await db.story.findFirst({
    where: { AND: [{ id }, viewableStories(viewerId)] },
  });
  if (!story || story.authorId === viewerId) throw forbidden();
  if (!isActive(story)) throw appError(409, "STORY_ENDED");
  return story;
}

export async function requireOwnStory(db, id, accountId) {
  const story = await db.story.findFirst({
    where: { id, authorId: accountId },
  });
  if (!story) throw forbidden();
  return story;
}

// Ҳалқаи гирди аватар (008-AC20). stories: танҳо Stories-и фаъоли барои бинанда дастрас.
// Барои худи муаллиф ҳалқа танҳо мавҷудияти Story-ро нишон медиҳад.
export function ringOf(stories, isOwn) {
  if (!stories.length) return null;
  const close = (list) => list.some((row) => row.audience === "CLOSE_FRIENDS");
  if (isOwn) return close(stories) ? "CLOSE" : "NEW";
  const fresh = stories.filter((row) => !row.views.length);
  if (fresh.length) return close(fresh) ? "CLOSE" : "NEW";
  return close(stories) ? "SEEN_CLOSE" : "SEEN";
}

export const ringSelect = (viewerId) => ({
  id: true,
  authorId: true,
  audience: true,
  publishedAt: true,
  createdAt: true,
  views: { where: { accountId: viewerId }, select: { storyId: true } },
});

// Ҳалқаҳо барои якчанд ҳисоб бо як дархост: { ID → ҳалқа }.
export async function readRings(db, viewerId, authorIds) {
  const ids = [...new Set(authorIds)];
  if (!ids.length) return () => null;
  const rows = await db.story.findMany({
    where: {
      authorId: { in: ids },
      OR: [
        {
          authorId: viewerId,
          state: "PUBLISHED",
          expiresAt: { gt: new Date() },
        },
        activeStories(viewerId),
      ],
    },
    select: ringSelect(viewerId),
  });
  const groups = Map.groupBy(rows, (row) => row.authorId);
  return (id) => ringOf(groups.get(id) ?? [], id === viewerId);
}
