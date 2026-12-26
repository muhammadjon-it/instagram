import { invalid } from "../utils/errors.js";
import { remixOpen } from "./access.js";
import { visibleAccount } from "./accountState.js";
import { afterCursor, beforeCursor, toCursor } from "./cursor.js";
import { withExtras } from "./postExtras.js";
import { postInclude, toPostDto } from "./publication.js";
import { readRanked } from "./rankedLists.js";
import {
  loadPosts,
  newest,
  rankPersonal,
  readCandidates,
  suggested,
} from "./recommend.js";

const PAGE = 10;
const DATE = "publishedAt";
const MAX_LIST = 500;
// Тамошои соҳиб сабт намешавад, пас нашри худӣ дар аввали For You танҳо ҳамин қадар мемонад (012-AC2).
const OWN_MS = 24 * 60 * 60_000;

const followedBy = (accountId) => ({
  followers: { some: { followerId: accountId, status: "ACCEPTED" } },
});
const notMutedBy = (accountId) => ({
  restrictedBy: { none: { ownerId: accountId, mutedPosts: true } },
});

// Лентаи Following (R-007): обунаи қабулшуда, бе муаллифоне, ки постҳояшон хомӯш карда шудаанд (R-123).
// Block обунаро мебардорад, пас онро алоҳида санҷидан лозим нест.
// Reel танҳо бо Share to Feed меояд (010-AC23).
const following = (accountId) => ({
  ...remixOpen(accountId),
  inFeed: true,
  state: "PUBLISHED",
  publishedAt: { not: null },
  authorId: { not: accountId },
  hiddenFor: { none: { accountId } },
  author: {
    ...visibleAccount,
    ...followedBy(accountId),
    ...notMutedBy(accountId),
  },
});
const favorites = (accountId) => ({
  AND: [
    following(accountId),
    { author: { favoriteOf: { some: { ownerId: accountId } } } },
  ],
});
// Лентаҳое, ки танҳо вақт тартиб медиҳад.
const BY_TIME = { following, favorites };
const VARIANTS = ["for-you", ...Object.keys(BY_TIME)];

const cursorOf = (row) => toCursor(row, row.id, DATE);

async function byTime(db, accountId, where, cursor) {
  const rows = await db.post.findMany({
    where: { AND: [where, afterCursor(cursor, "id", DATE)] },
    orderBy: newest,
    take: PAGE + 1,
    include: postInclude,
  });
  const page = rows.slice(0, PAGE);
  return {
    posts: await withExtras(db, accountId, page.map(toPostDto)),
    nextCursor: rows.length > PAGE ? cursorOf(page.at(-1)) : null,
    topCursor: page.length ? cursorOf(page[0]) : null,
  };
}

// Бознашри обунаҳо (R-042). Танҳо пости Public бознашр мешавад.
const repostsFor = (accountId, postIds) => ({
  postId: { in: postIds },
  post: { author: { visibility: "PUBLIC" } },
  account: {
    ...visibleAccount,
    ...followedBy(accountId),
    ...notMutedBy(accountId),
  },
});

async function withReposts(db, accountId, posts) {
  const rows = await db.repost.findMany({
    where: repostsFor(
      accountId,
      posts.map((post) => post.id),
    ),
    orderBy: { createdAt: "desc" },
    select: {
      postId: true,
      note: true,
      account: { select: { username: true } },
    },
  });
  return posts.map((post) => {
    const own = rows.filter((row) => row.postId === post.id);
    return {
      ...post,
      repostedBy:
        own.length && post.authorId !== accountId
          ? {
              username: own[0].account.username,
              note: own[0].note,
              count: own.length,
            }
          : null,
    };
  });
}

// Аввал нашрҳои нодидаи обунаҳо ва худи корбар аз нав ба кӯҳна, баъд тавсияи Public бо хол (R-033).
async function rankHome(db, accountId, first) {
  const fresh = await db.post.findMany({
    where: first,
    orderBy: newest,
    take: MAX_LIST,
    select: { id: true },
  });
  const known = new Set(fresh.map(({ id }) => id));
  const rows = (await readCandidates(db, accountId, { inFeed: true })).filter(
    ({ id }) => !known.has(id),
  );
  const reposts = await db.repost.findMany({
    where: repostsFor(
      accountId,
      rows.map(({ id }) => id),
    ),
    select: { postId: true },
  });
  const reposted = new Set(reposts.map(({ postId }) => postId));
  const rest = await rankPersonal(db, accountId, rows, ({ id }) =>
    Number(reposted.has(id)),
  );
  return [...fresh, ...rest].slice(0, MAX_LIST).map(({ id }) => id);
}

async function forYou(db, accountId, cursor, { lists, now }) {
  const own = {
    ...remixOpen(accountId),
    authorId: accountId,
    inFeed: true,
    state: "PUBLISHED",
    publishedAt: { gt: new Date(now().getTime() - OWN_MS) },
  };
  const wanted = {
    AND: [
      following(accountId),
      { preferences: { none: { accountId, kind: "NOT_INTERESTED" } } },
    ],
  };
  // Пеш аз сохтани рӯйхат: посте, ки дар ин миён мебарояд, бояд «нав» ҳисоб шавад.
  const top = await db.post.findFirst({
    where: following(accountId),
    orderBy: newest,
    select: { id: true, publishedAt: true },
  });
  const { items, nextCursor } = await readRanked(lists, {
    viewerId: accountId,
    name: "home",
    cursor,
    size: PAGE,
    build: () =>
      rankHome(db, accountId, {
        OR: [
          own,
          {
            AND: [
              wanted,
              { views: { none: { accountId, historyHidden: false } } },
            ],
          },
        ],
      }),
    load: (ids) =>
      loadPosts(
        db,
        accountId,
        {
          OR: [own, wanted, { AND: [suggested(accountId), { inFeed: true }] }],
        },
        ids,
      ),
  });
  return {
    posts: await withReposts(db, accountId, items),
    nextCursor,
    topCursor: top && cursorOf(top),
  };
}

export async function readFeed(
  db,
  accountId,
  { variant = "following", cursor },
  deps,
) {
  if (!VARIANTS.includes(variant)) throw invalid("variant");
  return variant === "for-you"
    ? forYou(db, accountId, cursor, deps)
    : byTime(db, accountId, BY_TIME[variant](accountId), cursor);
}

// Оё болотар аз cursor пости нав ҳаст? Бе cursor лента холӣ буд. Пости аз бойгонӣ баргашта нав нест.
export async function hasNewPosts(
  db,
  accountId,
  { variant = "following", after },
) {
  if (!VARIANTS.includes(variant)) throw invalid("variant");
  const where = (BY_TIME[variant] ?? following)(accountId);
  const found = await db.post.findFirst({
    where: {
      AND: [where, { restoredAt: null }, beforeCursor(after, "id", DATE)],
    },
    select: { id: true },
  });
  return { hasNew: Boolean(found) };
}
