import { withTransaction } from "../db/transaction.js";
import { forbidden } from "../utils/errors.js";
import { notify, withdraw } from "./notify.js";
import { listPeople } from "./people.js";
import { readPublication } from "./publication.js";
import { withExtra } from "./postExtras.js";

export function createLikeService(db) {
  return {
    async like(postId, accountId) {
      const post = await readPublication(db, "post", postId, accountId);
      await withTransaction(db, async (tx) => {
        const { count } = await tx.like.createMany({
          data: [{ postId, accountId }],
          skipDuplicates: true,
        });
        if (count)
          await notify(tx, post.authorId, {
            kind: "LIKE",
            actorId: accountId,
            postId,
          });
      });
      const { likeCount } = await withExtra(db, accountId, post);
      return { postId, liked: true, likeCount };
    },
    // Ҳуқуқи дидан лозим нест, барои ҳамин шумора дода намешавад.
    async unlike(postId, accountId) {
      await withTransaction(db, async (tx) => {
        await tx.like.deleteMany({ where: { postId, accountId } });
        await withdraw(tx, { kind: "LIKE", actorId: accountId, postId });
      });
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
