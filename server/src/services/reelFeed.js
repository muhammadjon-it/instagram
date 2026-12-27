import { Prisma } from "@prisma/client";
import { invalid } from "../utils/errors.js";
import { afterCursor, toCursor } from "./cursor.js";
import { withExtras } from "./postExtras.js";
import { postInclude, toPostDto } from "./publication.js";
import { readRanked } from "./rankedLists.js";
import {
  loadPosts,
  newest,
  others,
  rankPersonal,
  readCandidates,
  suggested,
} from "./recommend.js";

const PAGE = 6;
const MAX_LIST = 200;
const FRIEND_BATCH = 50;
const FRIENDS_SHOWN = 3;

// Ҳар рӯйхати Reels: бе Reel-и худи корбар, бе Hide ва бе муаллифи Mute (010-AC2).
const REEL = { kind: "REEL" };
const listed = (viewerId) => ({ AND: [REEL, others(viewerId)] });

export function createReelFeed(db, lists) {
  const load = (viewerId, where, ids) => loadPosts(db, viewerId, where, ids);

  // Аввал нодида, баъд холи мавзӯъ, баъд навтар (010-AC31).
  async function forYou(viewerId, cursor) {
    const { items, nextCursor } = await readRanked(lists, {
      viewerId,
      name: "reels",
      cursor,
      size: PAGE,
      build: async () =>
        (
          await rankPersonal(
            db,
            viewerId,
            await readCandidates(db, viewerId, REEL),
          )
        )
          .slice(0, MAX_LIST)
          .map((row) => row.id),
      load: (ids) => load(viewerId, suggested(viewerId), ids),
    });
    return { reels: items, nextCursor };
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
        JOIN "Account" a ON a."id" = f."followingId" AND a."state" = 'ACTIVE' AND a."role" = 'USER'
        WHERE f."followerId" = ${viewerId} AND f."status" = 'ACCEPTED'
    ),
    acts AS (
      SELECT "postId", "accountId", "createdAt" FROM "Like"
      UNION ALL SELECT "postId", "accountId", "createdAt" FROM "Repost"
      UNION ALL SELECT "postId", "authorId", "createdAt" FROM "Comment" WHERE "state" = 'VISIBLE' AND NOT "hidden"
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
