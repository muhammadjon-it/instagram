import { visibleAccount } from "./accountState.js";
import { readPublication } from "./publication.js";

export function createLikeService(db) {
  return {
    async like(postId, accountId) {
      await readPublication(db, "post", postId, accountId);
      await db.like.createMany({
        data: [{ postId, accountId }],
        skipDuplicates: true,
      });
      return {
        postId,
        liked: true,
        likeCount: await db.like.count({
          where: { postId, account: visibleAccount },
        }),
      };
    },
    async unlike(postId, accountId) {
      await db.like.deleteMany({ where: { postId, accountId } });
      return { postId, liked: false };
    },
  };
}
