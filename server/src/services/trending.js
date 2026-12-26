import { Prisma } from "@prisma/client";

// Машҳурӣ (R-070): амалҳо бо вазн, соати охир се баробар, ва ҳама бо гузашти вақт кам мешавад.
const POINTS = { like: 1, comment: 2, share: 3, save: 3, view: 0.2 };
const LAST_HOUR = 3;
const HOUR_MS = 60 * 60_000;

// Сутунҳо UTC-и бе минтақа доранд, пас сана пеш аз муқоиса ба UTC мегузарад.
const utc = (date) => Prisma.sql`(${date}::timestamptz AT TIME ZONE 'UTC')`;

// Map(postId → хол). Амали худи муаллиф ҳисоб намешавад.
export async function trendScores(db, ids, now = new Date()) {
  if (!ids.length) return new Map();
  const act = (table, points, who = "accountId") => Prisma.sql`
    SELECT "postId", ${Prisma.raw(`"${who}"`)} AS who, "createdAt", ${points}::float8 AS points
    FROM ${Prisma.raw(`"${table}"`)} WHERE "postId" = ANY(${ids})`;
  const rows = await db.$queryRaw`
    WITH acts AS (
      ${act("Like", POINTS.like)}
      UNION ALL ${act("Comment", POINTS.comment, "authorId")} AND "state" = 'VISIBLE' AND NOT "hidden"
      UNION ALL ${act("PostShare", POINTS.share)}
      UNION ALL ${act("Save", POINTS.save)}
      UNION ALL ${act("PostView", POINTS.view)}
    )
    SELECT p."id",
      ((coalesce(sum(a.points), 0) + ${LAST_HOUR}::float8 * coalesce(sum(a.points)
          FILTER (WHERE a."createdAt" > ${utc(new Date(now.getTime() - HOUR_MS))}), 0))
        / power(greatest(extract(epoch FROM ${utc(now)} - p."publishedAt") / 3600, 0) + 2, 1.5)
      )::float8 AS score
    FROM "Post" p LEFT JOIN acts a ON a."postId" = p."id" AND a.who <> p."authorId"
    WHERE p."id" = ANY(${ids}) GROUP BY p."id"`;
  return new Map(rows.map((row) => [row.id, row.score]));
}
