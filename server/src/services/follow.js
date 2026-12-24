import { withTransaction } from "../db/transaction.js";
import { forbidden, invalid, notFound } from "../utils/errors.js";
import { canViewAccount } from "./access.js";
import { isVisible, visibleAccount } from "./accountState.js";
import { listPeople } from "./people.js";
import { blocksBetween } from "./restriction.js";

const toDto = ({ followerId, followingId, status }) => ({
  followerId,
  followingId,
  status,
});

export function createFollowService(db) {
  return {
    async request(followerId, followingId) {
      if (typeof followingId !== "string" || followerId === followingId)
        throw invalid("followingId");
      return withTransaction(db, async (tx) => {
        // То анҷоми обуна намоёнӣ ва Block-и ҳисоб иваз намешаванд, вагарна дархост дар Public мемонд.
        const [target] =
          await tx.$queryRaw`SELECT "visibility"::text AS "visibility", "state"::text AS "state" FROM "Account" WHERE "id" = ${followingId} FOR SHARE`;
        if (!isVisible(target)) throw notFound();
        const block = await blocksBetween(tx, followerId, followingId);
        if (block.byOther) throw notFound();
        if (block.byViewer) throw forbidden();
        await tx.follow.createMany({
          data: [
            {
              followerId,
              followingId,
              status: target.visibility === "PRIVATE" ? "PENDING" : "ACCEPTED",
            },
          ],
          skipDuplicates: true,
        });
        return toDto(
          await tx.follow.findUniqueOrThrow({
            where: { followerId_followingId: { followerId, followingId } },
          }),
        );
      });
    },
    // Бекор кардани обуна ё дархост. Барои хориҷи обуначӣ тарафҳо баръакс дода мешаванд.
    async remove(followerId, followingId) {
      await db.follow.deleteMany({ where: { followerId, followingId } });
      return { followerId, followingId, status: null };
    },
    // Рад дархостро нест мекунад, то шахс баъдтар аз нав пурсида тавонад (ТЗ боби 4).
    async decide(followerId, followingId, accepted) {
      // Prisma филтри undefined-ро нодида мегирад: бе ин санҷиш ҳамаи дархостҳо якбора қабул мешуданд.
      if (typeof followerId !== "string" || !followerId)
        throw invalid("followerId");
      if (typeof accepted !== "boolean") throw invalid("accepted");
      const where = {
        followerId,
        followingId,
        status: "PENDING",
        follower: visibleAccount,
      };
      const { count } = accepted
        ? await db.follow.updateMany({ where, data: { status: "ACCEPTED" } })
        : await db.follow.deleteMany({ where });
      if (!count) throw notFound();
      return { followerId, followingId, status: accepted ? "ACCEPTED" : null };
    },
    requests: (viewerId, query) =>
      listPeople(db, {
        model: "follow",
        person: "follower",
        where: { followingId: viewerId, status: "PENDING" },
        viewerId,
        query,
      }),
    async followers(accountId, viewerId, query) {
      if (!(await canViewAccount(db, accountId, viewerId))) throw forbidden();
      return listPeople(db, {
        model: "follow",
        person: "follower",
        where: { followingId: accountId, status: "ACCEPTED" },
        viewerId,
        query,
      });
    },
    async following(accountId, viewerId, query) {
      if (!(await canViewAccount(db, accountId, viewerId))) throw forbidden();
      return listPeople(db, {
        model: "follow",
        person: "following",
        where: { followerId: accountId, status: "ACCEPTED" },
        viewerId,
        query,
      });
    },
  };
}
