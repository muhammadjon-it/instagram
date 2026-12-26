import crypto from "node:crypto";
import { Prisma } from "@prisma/client";
import { invalid } from "../utils/errors.js";
import { viewablePosts } from "./access.js";
import { afterCursor, toCursor } from "./cursor.js";
import { postScores } from "./interest.js";
import { withExtras } from "./postExtras.js";
import { postInclude, toPostDto } from "./publication.js";

const PAGE = 6;
const MAX_LIST = 200;
// Барои баҳодиҳӣ навтаринҳо кифоянд.
const MAX_CANDIDATES = 2000;
const LIST_TTL_MS = 30 * 60_000;
const LISTS_PER_ACCOUNT = 5;
const FRIEND_BATCH = 50;
const FRIENDS_SHOWN = 3;

const newest = [{ publishedAt: "desc" }, { id: "desc" }];
// Ҳар рӯйхати Reels: бе Reel-и худи корбар, бе Hide ва бе муаллифи Mute (010-AC2).
const listed = (viewerId) => ({
  AND: [
    { kind: "REEL", state: "PUBLISHED", publishedAt: { not: null } },
    { authorId: { not: viewerId } },
    { hiddenFor: { none: { accountId: viewerId } } },
    {
      author: {
        restrictedBy: { none: { ownerId: viewerId, mutedPosts: true } },
      },
    },
    viewablePosts(viewerId),
  ],
});
// For You: танҳо Public ва бе Don't suggest (R-069, R-071).
export const suggested = (viewerId) => ({
  AND: [
    listed(viewerId),
    {
      author: {
        visibility: "PUBLIC",
        notSuggestedBy: { none: { ownerId: viewerId } },
      },
    },
  ],
});

// Рӯйхати For You дар хотира: тамошои нав тартиби саҳифаҳоро вайрон намекунад (ADR-0038).
export function createReelLists({ now = () => new Date() } = {}) {
  const lists = new Map();
  return {
    add(accountId, ids) {
      for (const [key, list] of lists)
        if (list.until <= now()) lists.delete(key);
      const own = [...lists].filter(([, list]) => list.accountId === accountId);
      const extra = Math.max(0, own.length - LISTS_PER_ACCOUNT + 1);
      for (const [key] of own.slice(0, extra)) lists.delete(key);
      const key = crypto.randomUUID();
      lists.set(key, {
        accountId,
        ids,
        until: new Date(now().getTime() + LIST_TTL_MS),
      });
      return key;
    },
    get(accountId, key) {
      const list = lists.get(key);
      return list?.accountId === accountId && list.until > now()
        ? list.ids
        : null;
    },
  };
}

export function createReelFeed(db, lists) {
  const load = async (viewerId, where, ids) => {
    const rows = await db.post.findMany({
      where: { AND: [{ id: { in: ids } }, where] },
      include: postInclude,
    });
    const reels = await withExtras(db, viewerId, rows.map(toPostDto));
    return ids
      .map((id) => reels.find((reel) => reel.id === id))
      .filter(Boolean);
  };

  // Аввал нодида, баъд холи мавзӯъ, баъд навтар (010-AC31).
  async function rank(viewerId) {
    const rows = await db.post.findMany({
      where: suggested(viewerId),
      orderBy: newest,
      take: MAX_CANDIDATES,
      select: {
        id: true,
        views: {
          where: { accountId: viewerId, historyHidden: false },
          select: { id: true },
          take: 1,
        },
      },
    });
    const scores = await postScores(
      db,
      viewerId,
      rows.map((row) => row.id),
    );
    // toSorted устувор аст: дар холи баробар тартиби аз нав ба кӯҳна мемонад.
    return rows
      .toSorted(
        (a, b) =>
          a.views.length - b.views.length ||
          scores.get(b.id) - scores.get(a.id),
      )
      .slice(0, MAX_LIST)
      .map((row) => row.id);
  }

  async function forYou(viewerId, cursor) {
    const [, key, at] = /^([\w-]{36})\.(\d{1,3})$/.exec(cursor ?? "") ?? [];
    if (cursor && !key) throw invalid("cursor");
    let list = key ? lists.get(viewerId, key) : null;
    let id = key;
    let offset = Number(at ?? 0);
    // Рӯйхат гум шуд (бозоғозии сервер): нав сохта мешавад, такрорҳоро браузер мепартояд.
    if (!list) {
      list = await rank(viewerId);
      id = lists.add(viewerId, list);
      offset = 0;
    }
    // Ҳуқуқ барои ҳар саҳифа аз нав санҷида мешавад, пас саҳифа метавонад кӯтоҳтар бошад.
    const reels = [];
    while (reels.length < PAGE && offset < list.length) {
      const ids = list.slice(offset, offset + PAGE - reels.length);
      offset += ids.length;
      reels.push(...(await load(viewerId, suggested(viewerId), ids)));
    }
    return {
      reels,
      nextCursor: offset < list.length ? `${id}.${offset}` : null,
    };
  }

  async function following(viewerId, cursor) {
    const rows = await db.post.findMany({
      where: {
        AND: [
          listed(viewerId),
          {
            author: {
              followers: {
                some: { followerId: viewerId, status: "ACCEPTED" },
              },
            },
          },
          afterCursor(cursor, "id", "publishedAt"),
        ],
      },
      orderBy: newest,
      take: PAGE + 1,
      include: postInclude,
    });
    const page = rows.slice(0, PAGE);
    return {
      reels: await withExtras(db, viewerId, page.map(toPostDto)),
      nextCursor:
        rows.length > PAGE
          ? toCursor(page.at(-1), page.at(-1).id, "publishedAt")
          : null,
    };
  }

  // Reel-ҳое, ки дӯстон (обунаи тарафайн) лайк, шарҳ ё бознашр кардаанд, аз рӯйи амали охирин (010-AC3).
  // Сутунҳо UTC-и бе минтақа доранд, пас сана пеш аз муқоиса ба UTC мегузарад.
  const utc = (date) => Prisma.sql`(${date}::timestamptz AT TIME ZONE 'UTC')`;
  const friendActions = (viewerId, before) => db.$queryRaw`
    WITH friends AS (
      SELECT f."followingId" AS id FROM "Follow" f
        JOIN "Follow" b ON b."followerId" = f."followingId" AND b."followingId" = f."followerId"
          AND b."status" = 'ACCEPTED'
        JOIN "Account" a ON a."id" = f."followingId" AND a."state" = 'ACTIVE'
        WHERE f."followerId" = ${viewerId} AND f."status" = 'ACCEPTED'
    ),
    acts AS (
      SELECT "postId", "accountId", "createdAt" FROM "Like"
      UNION ALL SELECT "postId", "accountId", "createdAt" FROM "Repost"
      UNION ALL SELECT "postId", "authorId", "createdAt" FROM "Comment" WHERE "state" = 'VISIBLE'
    ),
    people AS (
      SELECT x."postId", x."accountId", max(x."createdAt") AS at
      FROM acts x JOIN friends ON friends.id = x."accountId"
        JOIN "Post" p ON p."id" = x."postId" AND p."kind" = 'REEL' AND p."state" = 'PUBLISHED'
      GROUP BY 1, 2
    )
    SELECT "postId" AS id, max(at) AS "createdAt",
      (array_agg("accountId" ORDER BY at DESC))[1:${FRIENDS_SHOWN}::int] AS friends,
      count(*)::int AS count
    FROM people GROUP BY "postId"
    ${
      before
        ? Prisma.sql`HAVING max(at) < ${utc(before.createdAt)}
            OR (max(at) = ${utc(before.createdAt)} AND "postId" < ${before.id})`
        : Prisma.empty
    }
    ORDER BY 2 DESC, 1 DESC LIMIT ${FRIEND_BATCH}`;

  async function friends(viewerId, cursor) {
    const [, time, id] = /^(\d{1,15})_(\w{1,100})$/.exec(cursor ?? "") ?? [];
    if (cursor && !id) throw invalid("cursor");
    let before = id ? { createdAt: new Date(Number(time)), id } : null;
    const found = [];
    // Ҳуқуқ баъди тартиб санҷида мешавад, пас то пур шудани саҳифа қисми навбатӣ мехонем.
    while (found.length <= PAGE) {
      const rows = await friendActions(viewerId, before);
      const open = await load(
        viewerId,
        listed(viewerId),
        rows.map((row) => row.id),
      );
      found.push(
        ...open.map((reel) => ({
          reel,
          act: rows.find((row) => row.id === reel.id),
        })),
      );
      if (rows.length < FRIEND_BATCH) break;
      before = rows.at(-1);
    }
    const page = found.slice(0, PAGE);
    const people = await db.account.findMany({
      where: { id: { in: page.flatMap(({ act }) => act.friends) } },
      select: postInclude.author.select,
    });
    return {
      reels: page.map(({ reel, act }) => ({
        ...reel,
        friends: {
          count: act.count,
          people: act.friends
            .map((friendId) => people.find((person) => person.id === friendId))
            .filter(Boolean)
            .map((person) => ({
              id: person.id,
              username: person.username,
              avatarMediaId: person.profile?.avatarMediaId ?? null,
            })),
        },
      })),
      nextCursor:
        found.length > PAGE
          ? toCursor(page.at(-1).act, page.at(-1).reel.id)
          : null,
    };
  }

  const tabs = { "for-you": forYou, following, friends };
  return {
    async list(viewerId, { tab = "for-you", cursor }) {
      if (!Object.hasOwn(tabs, tab)) throw invalid("tab");
      return tabs[tab](viewerId, cursor);
    },
  };
}
