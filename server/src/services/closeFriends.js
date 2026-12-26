import { withTransaction } from "../db/transaction.js";
import { invalid, notFound } from "../utils/errors.js";
import { listByName } from "./people.js";
import { notBlocked } from "./relations.js";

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
    list(ownerId, { list = "members", ...query }) {
      if (!["members", "suggested"].includes(list)) throw invalid("list");
      const isMember = { ownerId };
      return listByName(
        db,
        ownerId,
        list === "members"
          ? { closeFriendOf: { some: isMember } }
          : { closeFriendOf: { none: isMember }, ...connected(ownerId) },
        query,
      );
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
