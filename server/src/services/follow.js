import { invalid, notFound } from "../utils/errors.js";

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
      const target = await db.account.findUnique({
        where: { id: followingId },
        select: { visibility: true },
      });
      if (!target) throw notFound();
      await db.follow.createMany({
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
        await db.follow.findUniqueOrThrow({
          where: { followerId_followingId: { followerId, followingId } },
        }),
      );
    },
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
      const where = { followerId, followingId, status: "PENDING" };
      const { count } = accepted
        ? await db.follow.updateMany({ where, data: { status: "ACCEPTED" } })
        : await db.follow.deleteMany({ where });
      if (!count) throw notFound();
      return { followerId, followingId, status: accepted ? "ACCEPTED" : null };
    },
  };
}
