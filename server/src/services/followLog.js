import { Prisma } from "@prisma/client";
import { viewablePosts } from "./access.js";

// Ҳар оғоз ва қатъи обунаи қабулшуда барои омори обуначиён (011, D6).
// Обунаро танҳо бо ҳамин функсияҳо қабул ё нест кунед, вагарна афзоиш нодуруст мешавад.
export const logGained = (tx, followers, followingId, postId = null) =>
  tx.followEvent.createMany({
    data: followers.map((followerId) => ({
      followerId,
      followingId,
      gained: true,
      postId,
    })),
  });

// Обуна ё дархостро нест мекунад. Дархости қабулнашуда ба омор намеравад.
// Favorites танҳо байни обунаҳо ҳаст, пас бо обуна меравад (012-AC12).
export async function dropFollows(tx, where) {
  const found = await tx.follow.findMany({ where, select: { id: true } });
  if (!found.length) return;
  // RETURNING: ду қатъи ҳамзамон як обунаро ду бор намешуморанд.
  const gone = await tx.$queryRaw`DELETE FROM "Follow"
    WHERE "id" IN (${Prisma.join(found.map((row) => row.id))})
    RETURNING "followerId", "followingId", "status"`;
  if (!gone.length) return;
  await tx.favorite.deleteMany({
    where: {
      OR: gone.map(({ followerId, followingId }) => ({
        ownerId: followerId,
        targetId: followingId,
      })),
    },
  });
  await tx.followEvent.createMany({
    data: gone
      .filter((row) => row.status === "ACCEPTED")
      .map(({ followerId, followingId }) => ({
        followerId,
        followingId,
        gained: false,
      })),
  });
}

// Reel-е, ки обуна аз он омад. Манбаи нодуруст обунаро намебандад, танҳо сабт намешавад.
export async function followSource(tx, followerId, followingId, postId) {
  if (typeof postId !== "string") return null;
  const post = await tx.post.findFirst({
    where: {
      AND: [
        { id: postId, authorId: followingId, kind: "REEL", state: "PUBLISHED" },
        viewablePosts(followerId),
      ],
    },
    select: { id: true },
  });
  return post?.id ?? null;
}
