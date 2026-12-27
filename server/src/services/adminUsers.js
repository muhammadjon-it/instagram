import { Prisma } from "@prisma/client";
import { invalid } from "../utils/errors.js";
import { toPerson } from "./adminContent.js";
import { LANGUAGES } from "./authRules.js";
import { afterCursor, toCursor } from "./cursor.js";

const PAGE = 30;

export function createAdminUsers({ db }) {
  // Чанд шикоят аз маводи ҳар ҳисоб омадааст. Паёмҳо аз нусхаи худи шикоят.
  async function reportsOf(ids) {
    if (!ids.length) return new Map();
    const rows = await db.$queryRaw`
      SELECT "owner", COUNT(*)::int AS "count" FROM (
        SELECT p."authorId" AS "owner" FROM "Report" r JOIN "Post" p ON r."kind" = 'POST' AND p."id" = r."targetId"
        UNION ALL
        SELECT c."authorId" FROM "Report" r JOIN "Comment" c ON r."kind" = 'COMMENT' AND c."id" = r."targetId"
        UNION ALL
        SELECT r."snapshot"->>'senderId' FROM "Report" r WHERE r."kind" = 'MESSAGE'
      ) x WHERE "owner" IN (${Prisma.join(ids)}) GROUP BY "owner"`;
    return new Map(rows.map((row) => [row.owner, row.count]));
  }

  return {
    // Почта ва рақам ба ин ҷавоб намеоянд (043-AC15).
    async list({ q = "", banned, cursor }) {
      if (typeof q !== "string" || q.length > 60) throw invalid("q");
      const name = { contains: q.trim(), mode: "insensitive" };
      const rows = await db.account.findMany({
        where: {
          AND: [
            { state: banned === "1" ? "BANNED" : { not: "DELETED" } },
            q.trim()
              ? { OR: [{ username: name }, { profile: { displayName: name } }] }
              : {},
            afterCursor(cursor),
          ],
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: PAGE + 1,
        select: {
          id: true,
          username: true,
          state: true,
          role: true,
          createdAt: true,
          profile: { select: { displayName: true, avatarMediaId: true } },
          _count: { select: { posts: { where: { state: "PUBLISHED" } } } },
        },
      });
      const page = rows.slice(0, PAGE);
      const reports = await reportsOf(page.map(({ id }) => id));
      return {
        users: page.map((row) => ({
          ...toPerson(row),
          createdAt: row.createdAt,
          posts: row._count.posts,
          reports: reports.get(row.id) ?? 0,
        })),
        nextCursor:
          rows.length > PAGE ? toCursor(page.at(-1), page.at(-1).id) : null,
      };
    },

    // Забони панел. Дигар танзимоти профил барои admin нест (043-AC17).
    async setLanguage(accountId, language) {
      if (!LANGUAGES.includes(language)) throw invalid("language");
      await db.profile.update({ where: { accountId }, data: { language } });
      return { language };
    },

    async actions(cursor) {
      const rows = await db.adminAction.findMany({
        where: afterCursor(cursor),
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: PAGE + 1,
        omit: { before: true, adminId: true, accountId: true },
      });
      const page = rows.slice(0, PAGE);
      return {
        actions: page,
        nextCursor:
          rows.length > PAGE ? toCursor(page.at(-1), page.at(-1).id) : null,
      };
    },
  };
}
