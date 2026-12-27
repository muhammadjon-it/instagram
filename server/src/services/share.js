import { Prisma } from "@prisma/client";
import { AppError, invalid } from "../utils/errors.js";
import { requireCard } from "./card.js";
import { readChats } from "./chatRows.js";
import { createConversationService } from "./conversation.js";
import { createMessageService, readBody } from "./message.js";

export const MAX_PEOPLE = 10;
const PAGE = 30;

export function createShareService(db, options) {
  const chats = createConversationService(db, options);
  const messages = createMessageService(db, options);
  return {
    // Ба ҳар қабулкунанда паёми алоҳида. Хатои яке дигаронро намебандад (009-AC23).
    // conversationIds: гурӯҳҳо (R-114), дар ҳар гурӯҳ як паём.
    async send(
      senderId,
      { card, accountIds, conversationIds = [], body, key },
    ) {
      if (
        !Array.isArray(conversationIds) ||
        new Set(conversationIds).size !== conversationIds.length ||
        !conversationIds.every((id) => typeof id === "string" && id)
      )
        throw invalid("conversationIds");
      if (
        !Array.isArray(accountIds) ||
        !(accountIds.length + conversationIds.length) ||
        new Set(accountIds).size !== accountIds.length ||
        !accountIds.every((id) => typeof id === "string" && id !== senderId)
      )
        throw invalid("accountIds");
      if (accountIds.length + conversationIds.length > MAX_PEOPLE)
        throw invalid("accountIds", "MAX");
      if (typeof key !== "string" || !key || key.length > 100)
        throw invalid("key");
      const text = body?.trim?.() ? readBody(body) : null;
      await requireCard(db, senderId, card);
      const [sent, failed] = [[], []];
      const targets = [
        ...accountIds.map((accountId) => ({ accountId })),
        ...conversationIds.map((id) => ({ groupId: id })),
      ];
      for (const { accountId = null, groupId } of targets) {
        try {
          const conversationId =
            groupId ?? (await chats.open(senderId, accountId)).id;
          sent.push({
            accountId,
            conversationId,
            ...(await messages.send({
              conversationId,
              senderId,
              clientMessageId: key,
              body: text,
              card,
            })),
          });
        } catch (error) {
          if (!(error instanceof AppError) || error.statusCode >= 500)
            throw error;
          failed.push(accountId ?? groupId);
        }
      }
      return { sent, failed };
    },
    // Аввал дӯстон, баъд чатҳо, обунаҳо ва обуначиён. Бо матн: ҳар ҳисоби бе Block (R-043).
    async people(viewerId, { q = "", cursor }) {
      if (q.length > 100) throw invalid("q", "TOO_LONG");
      if (!q.isWellFormed() || q.includes("\0")) throw invalid("q");
      if (cursor && !/^\d{1,5}$/.test(cursor)) throw invalid("cursor");
      const offset = Number(cursor || 0);
      const text = q.normalize("NFC").trim().replace(/^@/, "");
      const rows = await db.$queryRaw`
        WITH x AS (
          SELECT a."id", a."username", p."displayName", p."avatarMediaId",
            EXISTS (SELECT 1 FROM "Follow" f WHERE f."followerId" = ${viewerId}
              AND f."followingId" = a."id" AND f."status" = 'ACCEPTED') AS "follows",
            EXISTS (SELECT 1 FROM "Follow" f WHERE f."followingId" = ${viewerId}
              AND f."followerId" = a."id" AND f."status" = 'ACCEPTED') AS "followed",
            (SELECT max(m."seq") FROM "Message" m JOIN "Conversation" c ON c."id" = m."conversationId" AND NOT c."isGroup"
              JOIN "ConversationParticipant" mine ON mine."conversationId" = c."id" AND mine."accountId" = ${viewerId}
              JOIN "ConversationParticipant" o ON o."conversationId" = c."id" AND o."accountId" = a."id"
              WHERE m."seq" > mine."clearedSeq" AND m."unsentAt" IS NULL) AS "last"
          FROM "Account" a LEFT JOIN "Profile" p ON p."accountId" = a."id"
          WHERE a."state" = 'ACTIVE' AND a."role" = 'USER' AND a."id" <> ${viewerId}
            AND NOT EXISTS (SELECT 1 FROM "Restriction" r WHERE r."blocked" AND (
              (r."ownerId" = ${viewerId} AND r."targetId" = a."id") OR
              (r."targetId" = ${viewerId} AND r."ownerId" = a."id")))
            AND ${
              text
                ? Prisma.sql`search_key(${text}) <> '' AND (
                    strpos(search_key(a."username"), search_key(${text})) > 0 OR
                    strpos(search_key(coalesce(p."displayName", '')), search_key(${text})) > 0)`
                : Prisma.sql`TRUE`
            }
        )
        SELECT "id", "username", "displayName", "avatarMediaId" FROM x
        ${text ? Prisma.empty : Prisma.sql`WHERE "follows" OR "followed" OR "last" IS NOT NULL`}
        ORDER BY ("follows" AND "followed") DESC, "last" DESC NULLS LAST,
          "follows" DESC, "followed" DESC, "username"
        LIMIT ${PAGE + 1} OFFSET ${offset}`;
      // Гурӯҳҳои худи корбар танҳо дар саҳифаи аввал.
      const groups = offset
        ? []
        : await readChats(db, viewerId, {
            where: Prisma.sql`x."isGroup" AND x."folder" = 'CHATS' AND x."leftSeq" IS NULL AND x."lastSeq" IS NOT NULL
              AND (NOT x."isChannel" OR x."adminId" = ${viewerId}) AND ${
                text
                  ? Prisma.sql`search_key(${text}) <> '' AND strpos(search_key(coalesce(x."title", '')), search_key(${text})) > 0`
                  : Prisma.sql`TRUE`
              }`,
            limit: PAGE,
          });
      return {
        groups: await chats.describe(viewerId, groups),
        people: rows.slice(0, PAGE),
        nextCursor: rows.length > PAGE ? String(offset + PAGE) : null,
      };
    },
  };
}
