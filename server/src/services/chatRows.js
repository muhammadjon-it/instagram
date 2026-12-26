import { Prisma } from "@prisma/client";

// Чатҳои дунафараи бинанда бо папка (ADR-0037). Ягона ҷое, ки қоидаи R-129 ҳисоб мешавад:
// Restrict → REQUESTS; қабулшуда, навиштагӣ ё Follow → CHATS; паёми дигарон → REQUESTS.
// Дархосте, ки калимаи Hidden Words дорад → HIDDEN (R-127).
export const readChats = (
  db,
  viewerId,
  { where = Prisma.sql`TRUE`, limit = 1000 } = {},
) => {
  const flag = (owner, target, name) => Prisma.sql`EXISTS (
    SELECT 1 FROM "Restriction" r
    WHERE r."ownerId" = ${owner} AND r."targetId" = ${target} AND r.${Prisma.raw(`"${name}"`)})`;
  const follows = (from, to) => Prisma.sql`EXISTS (
    SELECT 1 FROM "Follow" f
    WHERE f."followerId" = ${from} AND f."followingId" = ${to} AND f."status" = 'ACCEPTED')`;
  const me = Prisma.sql`me."accountId"`;
  const other = Prisma.sql`o."accountId"`;
  const incoming = Prisma.sql`m."conversationId" = me."conversationId"
    AND m."senderId" <> me."accountId" AND m."unsentAt" IS NULL`;
  return db.$queryRaw`
    WITH chat AS (
      SELECT c."id", me."acceptedAt", me."clearedSeq", me."seenSeq",
        o."accountId" AS "otherId", o."acceptedAt" AS "otherAcceptedAt",
        o."deliveredSeq" AS "otherDeliveredSeq", o."seenSeq" AS "otherSeenSeq",
        ${flag(me, other, "restricted")} AS "restricted",
        ${flag(other, me, "restricted")} AS "restrictedByOther",
        ${flag(me, other, "blocked")} AS "blocked",
        ${flag(other, me, "blocked")} AS "blockedByOther",
        ${follows(me, other)} AS "follows",
        ${follows(other, me)} AS "followedBy",
        (SELECT max(m."seq") FROM "Message" m
          WHERE m."conversationId" = c."id" AND m."unsentAt" IS NULL
            AND m."seq" > me."clearedSeq") AS "lastSeq",
        EXISTS (SELECT 1 FROM "Message" m
          WHERE ${incoming} AND m."seq" > me."clearedSeq") AS "hasIncoming",
        EXISTS (SELECT 1 FROM "Message" m
          WHERE ${incoming} AND m."seq" > me."clearedSeq" AND m."flagged") AS "flagged",
        (SELECT count(*)::int FROM "Message" m
          WHERE ${incoming} AND m."seq" > greatest(me."clearedSeq", me."seenSeq")) AS "unread"
      FROM "ConversationParticipant" me
      JOIN "Conversation" c ON c."id" = me."conversationId" AND c."pairKey" IS NOT NULL
      JOIN "ConversationParticipant" o
        ON o."conversationId" = c."id" AND o."accountId" <> me."accountId"
      WHERE me."accountId" = ${viewerId}
    ), sorted AS (
      SELECT chat.*,
        ("acceptedAt" IS NULL AND NOT "follows" AND "hasIncoming") AS "pending"
      FROM chat
    ), x AS (
      SELECT sorted.*,
        CASE WHEN NOT ("restricted" OR "pending") THEN 'CHATS'
          WHEN "flagged" THEN 'HIDDEN' ELSE 'REQUESTS' END AS "folder"
      FROM sorted
    )
    SELECT * FROM x WHERE ${where}
    ORDER BY "lastSeq" DESC NULLS LAST, "id"
    LIMIT ${limit}`;
};

export const readChat = async (db, viewerId, id) =>
  (await readChats(db, viewerId, { where: Prisma.sql`x."id" = ${id}` }))[0];

// Рақами назди Messages: чатҳои нохондаи Chats, на паёмҳо ва на дархостҳо (009-AC7).
export const countUnreadChats = async (db, viewerId) =>
  (
    await readChats(db, viewerId, {
      where: Prisma.sql`x."folder" = 'CHATS' AND x."unread" > 0`,
    })
  ).length;

// Ҳар навиштан ба чат аввал ҳамин сатрро қулф мекунад, вагарна рақамҳо бо тартиби дигар намоён мешаванд (ADR-0037).
export const lockChat = (tx, id) =>
  tx.$queryRaw`SELECT "id" FROM "Conversation" WHERE "id" = ${id} FOR UPDATE`;
