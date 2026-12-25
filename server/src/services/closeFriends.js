import { withTransaction } from "../db/transaction.js";
import { invalid, notFound } from "../utils/errors.js";
import { notBlocked } from "./relations.js";

const PAGE = 30;

export const countCloseFriends = (db, ownerId) =>
  db.closeFriend.count({ where: { ownerId, friend: notBlocked(ownerId) } });

// Обуначиён ва обунашудагон: танҳо онҳоро илова кардан мумкин аст (008-AC37).
const connected = (ownerId) => ({
  OR: [
    { followers: { some: { followerId: ownerId, status: "ACCEPTED" } } },
    { following: { some: { followingId: ownerId, status: "ACCEPTED" } } },
  ],
});

export function createCloseFriendsService(db) {
  return {
    // list: members — рӯйхат, suggested — касоне, ки илова кардан мумкин аст. Тартиб аз рӯйи ном.
    async list(ownerId, { list = "members", q = "", cursor = "" }) {
      if (!["members", "suggested"].includes(list)) throw invalid("list");
      if (q.length > 100) throw invalid("q");
      if (cursor && !/^[a-z0-9._]{1,100}$/.test(cursor))
        throw invalid("cursor");
      const text = q.trim();
      const isMember = { ownerId };
      const rows = await db.account.findMany({
        where: {
          AND: [
            { id: { not: ownerId }, username: { gt: cursor } },
            notBlocked(ownerId),
            list === "members"
              ? { closeFriendOf: { some: isMember } }
              : {
                  closeFriendOf: { none: isMember },
                  ...connected(ownerId),
                },
            text
              ? {
                  OR: [
                    { username: { contains: text, mode: "insensitive" } },
                    {
                      profile: {
                        displayName: { contains: text, mode: "insensitive" },
                      },
                    },
                  ],
                }
              : {},
          ],
        },
        orderBy: { username: "asc" },
        take: PAGE + 1,
        select: {
          id: true,
          username: true,
          profile: { select: { displayName: true, avatarMediaId: true } },
        },
      });
      const page = rows.slice(0, PAGE);
      return {
        accounts: page.map((row) => ({
          id: row.id,
          username: row.username,
          displayName: row.profile?.displayName ?? null,
          avatarMediaId: row.profile?.avatarMediaId ?? null,
        })),
        nextCursor: rows.length > PAGE ? page.at(-1).username : null,
      };
    },
    async add(ownerId, friendId) {
      if (ownerId === friendId) throw invalid("accountId");
      await withTransaction(db, async (tx) => {
        // Ҳамон қулфи Block (restriction.js): баъди Block узвият намемонад.
        await tx.$queryRaw`SELECT "id" FROM "Account" WHERE "id" IN (${ownerId}, ${friendId}) ORDER BY "id" FOR NO KEY UPDATE`;
        const found = await tx.account.findFirst({
          where: {
            AND: [{ id: friendId }, notBlocked(ownerId), connected(ownerId)],
          },
          select: { id: true },
        });
        if (!found) throw notFound();
        await tx.closeFriend.createMany({
          data: [{ ownerId, friendId }],
          skipDuplicates: true,
        });
      });
      return { accountId: friendId, closeFriend: true };
    },
    async remove(ownerId, friendId) {
      await db.closeFriend.deleteMany({ where: { ownerId, friendId } });
      return { accountId: friendId, closeFriend: false };
    },
  };
}
