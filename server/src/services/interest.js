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

// Таваҷҷуҳи корбар: Map(мавзӯъ → хол). Холӣ: ӯ ҳоло амал надорад ё Reset кардааст (R-072, R-074).
// Хол нигоҳ дошта намешавад: амали бекоршуда сатр надорад, пас холаш низ нест (010-AC32, ADR-0038).
export async function readTaste(db, accountId) {
  // Амалҳои пеш аз Reset мемонанд, вале хол намедиҳанд.
  const counted = Prisma.sql`"createdAt" >= (SELECT since FROM me)`;
  const act = (table, weight) => Prisma.sql`
    SELECT DISTINCT "postId", ${weight}::int AS points FROM ${Prisma.raw(`"${table}"`)}
    WHERE "accountId" = ${accountId} AND ${counted}`;
  const rows = await db.$queryRaw`
    WITH topics AS (${postTopics}),
    me AS (
      SELECT coalesce("tasteSince", '-infinity'::timestamp) AS since FROM "Account" WHERE "id" = ${accountId}
    ),
    -- Тамошои видео: Reel ё пости як видео. Намоиши акс ва карусел худкор аст ва хол намедиҳад (012-AC26).
    watched AS (
      SELECT v."postId", v."completed" FROM "PostView" v
        JOIN "Post" p ON p."id" = v."postId"
      WHERE v."accountId" = ${accountId} AND v.${counted} AND (p."kind" = 'REEL' OR
        (SELECT count(*) = 1 AND bool_and(m."mimeType" LIKE 'video/%') FROM "Media" m WHERE m."postId" = p."id"))
    ),
    acts AS (
      ${act("Save", WEIGHTS.save)}
      UNION ALL ${act("ShareMark", WEIGHTS.share)}
      UNION ALL ${act("Like", WEIGHTS.like)}
      UNION ALL ${act("Repost", WEIGHTS.repost)}
      UNION ALL ${act("HiddenPost", WEIGHTS.hide)}
      UNION ALL SELECT DISTINCT "postId", ${WEIGHTS.comment}::int FROM "Comment"
        WHERE "authorId" = ${accountId} AND ${counted}
      UNION ALL SELECT DISTINCT "postId", ${WEIGHTS.fullView}::int FROM watched WHERE "completed"
      UNION ALL SELECT "postId", ${WEIGHTS.repeatView}::int FROM watched
        GROUP BY "postId" HAVING count(*) > 1
      UNION ALL SELECT "postId", CASE "kind" WHEN 'INTERESTED' THEN ${WEIGHTS.interested}::int
        ELSE ${WEIGHTS.notInterested}::int END FROM "PostPreference"
        WHERE "accountId" = ${accountId} AND ${counted}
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
        WHERE f."followerId" = ${accountId} AND f."status" = 'ACCEPTED' AND f.${counted}
    )
    SELECT topic, sum(points)::int AS total FROM points GROUP BY topic`;
  return new Map(rows.map((row) => [row.topic, row.total]));
}

// Мавзӯъҳои ҳар пост: Map(postId → [мавзӯъ]). Пости бе мавзӯъ дар он нест.
export async function topicsOf(db, postIds) {
  if (!postIds.length) return new Map();
  const rows = await db.$queryRaw`
    SELECT "postId", array_agg(topic ORDER BY topic) AS topics
    FROM (${postTopics}) t WHERE "postId" = ANY(${postIds}) GROUP BY "postId"`;
  return new Map(rows.map((row) => [row.postId, row.topics]));
}

// Холи мавод баландтарин холи мавзӯъҳои он аст, маводи бе мавзӯъ 0 дорад (R-068).
export const scoreOf = (taste, topics) =>
  topics ? Math.max(...topics.map((topic) => taste.get(topic) ?? 0)) : 0;

export async function postScores(db, accountId, postIds) {
  const [taste, topics] = await Promise.all([
    readTaste(db, accountId),
    topicsOf(db, postIds),
  ]);
  return new Map(postIds.map((id) => [id, scoreOf(taste, topics.get(id))]));
}
