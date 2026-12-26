import { withTransaction } from "../db/transaction.js";
import { invalid, notFound } from "../utils/errors.js";
import { listByName } from "./people.js";

const followedBy = (ownerId) => ({
  followers: { some: { followerId: ownerId, status: "ACCEPTED" } },
});

// Favorites (R-034): танҳо аз байни обунаҳо. Он шахс хабар намегирад.
export function createFavoriteService(db) {
  return {
    // list: members — рӯйхат, suggested — обунаҳое, ки илова кардан мумкин аст.
    list(ownerId, { list = "members", ...query }) {
      if (!["members", "suggested"].includes(list)) throw invalid("list");
      const mine = { ownerId };
      return listByName(
        db,
        ownerId,
        list === "members"
          ? { favoriteOf: { some: mine } }
          : { favoriteOf: { none: mine }, ...followedBy(ownerId) },
        query,
      );
    },
    async add(ownerId, targetId) {
      await withTransaction(db, async (tx) => {
        // Қулфи обуна: қатъи ҳамзамон интизор мешавад ва баъд ин сатрро низ нест мекунад (followLog.js).
        const follow = await tx.$queryRaw`SELECT "id" FROM "Follow"
          WHERE "followerId" = ${ownerId} AND "followingId" = ${targetId} AND "status" = 'ACCEPTED' FOR UPDATE`;
        if (!follow.length) throw notFound();
        await tx.favorite.createMany({
          data: [{ ownerId, targetId }],
          skipDuplicates: true,
        });
      });
      return { accountId: targetId, favorite: true };
    },
    async remove(ownerId, targetId) {
      await db.favorite.deleteMany({ where: { ownerId, targetId } });
      return { accountId: targetId, favorite: false };
    },
  };
}
