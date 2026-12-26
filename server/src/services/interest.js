import { Prisma } from "@prisma/client";
import { postTopics } from "./topics.js";

// Вазнҳои R-068 ва R-069. Ҳар навъи амал барои як мавод як бор ҳисоб мешавад.
const WEIGHTS = {
  save: 10,
  share: 8,
  comment: 6,
  like: 5,
  follow: 5,
  repost: 5,
  fullView: 4,
  repeatView: 3,
  interested: 10,
  notInterested: -15,
  hide: -20,
};
const FOLLOW_POSTS = 10;

// Холи ҳар пост барои ин корбар: Map(postId → хол). Маводи бе мавзӯъ 0 дорад.
// Хол нигоҳ дошта намешавад: амали бекоршуда сатр надорад, пас холаш низ нест (010-AC32, ADR-0038).
export async function postScores(db, accountId, postIds) {
  if (!postIds.length) return new Map();
  const act = (table, weight) => Prisma.sql`
    SELECT DISTINCT "postId", ${weight}::int AS points FROM ${Prisma.raw(`"${table}"`)}
    WHERE "accountId" = ${accountId}`;
  const rows = await db.$queryRaw`
    WITH topics AS (${postTopics}),
    watched AS (
      SELECT v."postId", v."completed" FROM "PostView" v
        JOIN "Post" p ON p."id" = v."postId" AND p."kind" = 'REEL'
      WHERE v."accountId" = ${accountId}
    ),
    acts AS (
      ${act("Save", WEIGHTS.save)}
      UNION ALL ${act("ShareMark", WEIGHTS.share)}
      UNION ALL ${act("Like", WEIGHTS.like)}
      UNION ALL ${act("Repost", WEIGHTS.repost)}
      UNION ALL ${act("HiddenPost", WEIGHTS.hide)}
      UNION ALL SELECT DISTINCT "postId", ${WEIGHTS.comment}::int FROM "Comment" WHERE "authorId" = ${accountId}
      -- Тамошои пост ҳоло хол намедиҳад: онро 012 ҳал мекунад.
      UNION ALL SELECT DISTINCT "postId", ${WEIGHTS.fullView}::int FROM watched WHERE "completed"
      UNION ALL SELECT "postId", ${WEIGHTS.repeatView}::int FROM watched
        GROUP BY "postId" HAVING count(*) > 1
      UNION ALL SELECT "postId", CASE "kind" WHEN 'INTERESTED' THEN ${WEIGHTS.interested}::int
        ELSE ${WEIGHTS.notInterested}::int END FROM "PostPreference" WHERE "accountId" = ${accountId}
    ),
    points AS (
      SELECT t.topic, acts.points FROM acts JOIN topics t ON t."postId" = acts."postId"
      UNION ALL
      -- Обуна: ҳар мавзӯи 10 нашри охирини муаллиф.
      SELECT recent.topic, ${WEIGHTS.follow}::int FROM "Follow" f
        CROSS JOIN LATERAL (
          SELECT DISTINCT t.topic FROM (
            SELECT p."id" FROM "Post" p
            WHERE p."authorId" = f."followingId" AND p."state" = 'PUBLISHED'
            ORDER BY p."publishedAt" DESC NULLS LAST, p."id" DESC LIMIT ${FOLLOW_POSTS}
          ) last JOIN topics t ON t."postId" = last."id"
        ) AS recent
        WHERE f."followerId" = ${accountId} AND f."status" = 'ACCEPTED'
    ),
    totals AS (SELECT topic, sum(points)::int AS total FROM points GROUP BY topic)
    SELECT t."postId", max(coalesce(totals.total, 0))::int AS score
    FROM topics t LEFT JOIN totals ON totals.topic = t.topic
    WHERE t."postId" IN (${Prisma.join(postIds)})
    GROUP BY t."postId"`;
  const scores = new Map(rows.map((row) => [row.postId, row.score]));
  return new Map(postIds.map((id) => [id, scores.get(id) ?? 0]));
}
