import { withTransaction } from "../db/transaction.js";
import { forbidden, invalid, notFound } from "../utils/errors.js";
import { canViewAccount } from "./access.js";
import { isVisible, visibleAccount } from "./accountState.js";
import { dropFollows, followSource, logGained } from "./followLog.js";
import { notify, notifyAccepted, withdrawFollow } from "./notify.js";
import { listPeople } from "./people.js";
import { blocksBetween } from "./restriction.js";

const toDto = ({ followerId, followingId, status }) => ({
  followerId,
  followingId,
  status,
});

export function createFollowService(db) {
  return {
    // fromPostId: Reel-е, ки дар плеераш Follow пахш шуд (R-087).
    async request(followerId, followingId, fromPostId) {
      if (typeof followingId !== "string" || followerId === followingId)
        throw invalid("followingId");
      return withTransaction(db, async (tx) => {
        // То анҷоми обуна намоёнӣ ва Block-и ҳисоб иваз намешаванд, вагарна дархост дар Public мемонд.
        const [target] =
          await tx.$queryRaw`SELECT "visibility"::text AS "visibility", "state"::text AS "state", "role"::text AS "role" FROM "Account" WHERE "id" = ${followingId} FOR SHARE`;
        if (!isVisible(target)) throw notFound();
        const block = await blocksBetween(tx, followerId, followingId);
        if (block.byOther) throw notFound();
        if (block.byViewer) throw forbidden();
        const isPrivate = target.visibility === "PRIVATE";
        const { count } = await tx.follow.createMany({
          data: [
            {
              followerId,
              followingId,
              status: isPrivate ? "PENDING" : "ACCEPTED",
            },
          ],
          skipDuplicates: true,
        });
        if (count && !isPrivate)
          await logGained(
            tx,
            [followerId],
            followingId,
            await followSource(tx, followerId, followingId, fromPostId),
          );
        if (count)
          await notify(tx, followingId, {
            kind: isPrivate ? "FOLLOW_REQUEST" : "FOLLOW",
            actorId: followerId,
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
      await withTransaction(db, async (tx) => {
        await dropFollows(tx, { followerId, followingId });
        await withdrawFollow(tx, followerId, followingId);
      });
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
      await withTransaction(db, async (tx) => {
        const { count } = accepted
          ? await tx.follow.updateMany({ where, data: { status: "ACCEPTED" } })
          : await tx.follow.deleteMany({ where });
        if (!count) throw notFound();
        if (accepted) {
          await logGained(tx, [followerId], followingId);
          await notifyAccepted(tx, [followerId], followingId);
        } else await withdrawFollow(tx, followerId, followingId);
      });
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
