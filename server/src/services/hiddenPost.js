import { readPublication } from "./publication.js";

// Hide: пост танҳо аз лентаи худи корбар меравад (R-047).
export async function hidePost(db, accountId, postId) {
  await readPublication(db, "post", postId, accountId);
  await db.hiddenPost.createMany({
    data: [{ postId, accountId }],
    skipDuplicates: true,
  });
  return { postId, hidden: true };
}

export async function unhidePost(db, accountId, postId) {
  await db.hiddenPost.deleteMany({ where: { postId, accountId } });
  return { postId, hidden: false };
}
