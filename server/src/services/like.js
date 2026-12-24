import { forbidden } from "../utils/errors.js";
import { listPeople } from "./people.js";
import { readPublication } from "./publication.js";
import { withExtra } from "./postExtras.js";

export function createLikeService(db) {
  return {
    async like(postId, accountId) {
      const post = await readPublication(db, "post", postId, accountId);
      await db.like.createMany({
        data: [{ postId, accountId }],
        skipDuplicates: true,
      });
      const { likeCount } = await withExtra(db, accountId, post);
      return { postId, liked: true, likeCount };
    },
    // Ҳуқуқи дидан лозим нест, барои ҳамин шумора дода намешавад.
    async unlike(postId, accountId) {
      await db.like.deleteMany({ where: { postId, accountId } });
      return { postId, liked: false };
    },
    async list(postId, viewerId, cursor) {
      const post = await readPublication(db, "post", postId, viewerId);
      if (post.likeCount === null) throw forbidden();
      const { items, nextCursor } = await listPeople(db, {
        model: "like",
        person: "account",
        where: { postId },
        viewerId,
        query: { cursor },
      });
      return { accounts: items, nextCursor };
    },
  };
}
