import { Prisma } from "@prisma/client";
import { readTaste, scoreOf } from "./interest.js";
import { readRanked } from "./rankedLists.js";
import { postTopics } from "./topics.js";

const PAGE = 20;
const MAX_LIST = 300;
const LAST_POSTS = 10;
const NAMES_SHOWN = 2;

// Ҳисобҳое, ки тавсия кардан мумкин аст, бо сабабашон. ids: танҳо ҳамин ҳисобҳо.
// Дӯстони умумии профили Private барои ғайриобуна пинҳонанд, пас ба тартиб ҳам намерасанд (R-016, 012-AC15).
const readPeople = (db, viewerId, ids) => {
  const blocked = (id) => Prisma.sql`EXISTS (
    SELECT 1 FROM "Restriction" r WHERE r."blocked" AND (
      (r."ownerId" = ${viewerId} AND r."targetId" = ${id}) OR
      (r."targetId" = ${viewerId} AND r."ownerId" = ${id})))`;
  const own = Prisma.sql`a."id"`;
  return db.$queryRaw`
    SELECT * FROM (SELECT a."id", a."username", p."displayName", p."avatarMediaId",
      a."visibility" = 'PUBLIC' AS open,
      EXISTS (SELECT 1 FROM "Follow" f WHERE f."followerId" = a."id"
        AND f."followingId" = ${viewerId} AND f."status" = 'ACCEPTED') AS "followsYou",
      (SELECT count(*)::int FROM "Follow" f JOIN "Account" x ON x."id" = f."followerId"
        WHERE f."followingId" = a."id" AND f."status" = 'ACCEPTED' AND x."state" = 'ACTIVE' AND x."role" = 'USER') AS "followerCount",
      CASE WHEN a."visibility" = 'PRIVATE' THEN ARRAY[]::text[]
        ELSE ARRAY(SELECT m."username" FROM "Follow" mine
          JOIN "Follow" theirs ON theirs."followerId" = mine."followingId"
            AND theirs."followingId" = a."id" AND theirs."status" = 'ACCEPTED'
          JOIN "Account" m ON m."id" = mine."followingId" AND m."state" = 'ACTIVE' AND m."role" = 'USER'
          WHERE mine."followerId" = ${viewerId} AND mine."status" = 'ACCEPTED'
          ORDER BY m."username") END AS mutuals
    FROM "Account" a LEFT JOIN "Profile" p ON p."accountId" = a."id"
    WHERE a."state" = 'ACTIVE' AND a."role" = 'USER' AND a."id" <> ${viewerId}
      ${ids ? Prisma.sql`AND a."id" = ANY(${ids})` : Prisma.empty}
      AND NOT EXISTS (SELECT 1 FROM "Follow" f WHERE f."followerId" = ${viewerId} AND f."followingId" = a."id")
      AND NOT EXISTS (SELECT 1 FROM "SuggestionBlock" s WHERE s."ownerId" = ${viewerId} AND s."targetId" = a."id")
      AND NOT ${blocked(own)}) people
    ORDER BY cardinality(mutuals) DESC, "followsYou" DESC, "followerCount" DESC, "id"
    LIMIT ${MAX_LIST}`;
};

// Мавзӯъҳои 10 нашри охирини ҳар ҳисоби Public.
async function topicsOfPeople(db, ids) {
  const rows = await db.$queryRaw`
    WITH topics AS (${postTopics})
    SELECT a.id, array_agg(DISTINCT t.topic) AS topics
    FROM unnest(${ids}::text[]) AS a(id)
      CROSS JOIN LATERAL (
        SELECT p."id" FROM "Post" p WHERE p."authorId" = a.id AND p."state" = 'PUBLISHED'
        ORDER BY p."publishedAt" DESC NULLS LAST, p."id" DESC LIMIT ${LAST_POSTS}
      ) last JOIN topics t ON t."postId" = last."id"
    GROUP BY a.id`;
  return new Map(rows.map((row) => [row.id, row.topics]));
}

// Дӯстони умумӣ → маро Follow мекунад → мавзӯъҳои ба ман маъқул → шумораи обуначиён (012-AC14).
async function rankPeople(db, viewerId) {
  const people = await readPeople(db, viewerId);
  const taste = await readTaste(db, viewerId);
  const topics = await topicsOfPeople(
    db,
    people.filter((row) => row.open).map((row) => row.id),
  );
  const score = (row) => scoreOf(taste, topics.get(row.id));
  return people
    .toSorted(
      (a, b) =>
        b.mutuals.length - a.mutuals.length ||
        b.followsYou - a.followsYou ||
        score(b) - score(a) ||
        b.followerCount - a.followerCount,
    )
    .map(({ id }) => id);
}

const reasonOf = ({ mutuals, followsYou }) => ({
  kind: mutuals.length ? "MUTUAL" : followsYou ? "FOLLOWS_YOU" : "FOR_YOU",
  usernames: mutuals.slice(0, NAMES_SHOWN),
  count: mutuals.length,
});

// Suggested for You ва See All (R-049).
export async function suggestAccounts(db, viewerId, cursor, lists) {
  const { items, nextCursor } = await readRanked(lists, {
    viewerId,
    name: "people",
    cursor,
    size: PAGE,
    build: () => rankPeople(db, viewerId),
    load: async (ids) => {
      const rows = await readPeople(db, viewerId, ids);
      return ids
        .map((id) => rows.find((row) => row.id === id))
        .filter(Boolean)
        .map((row) => ({
          id: row.id,
          username: row.username,
          displayName: row.displayName,
          avatarMediaId: row.avatarMediaId,
          followStatus: null,
          reason: reasonOf(row),
        }));
    },
  });
  return { accounts: items, nextCursor };
}
