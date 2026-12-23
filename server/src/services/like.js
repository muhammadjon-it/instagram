export function createLikeService(db) {
  return {
    async like(postId, accountId) {
      return db.$transaction((tx) => tx.like.upsert({ where: { postId_accountId: { postId, accountId } }, update: {}, create: { postId, accountId } }));
    },
    async unlike(postId, accountId) {
      return db.$transaction((tx) => tx.like.delete({ where: { postId_accountId: { postId, accountId } } }));
    },
  };
}
