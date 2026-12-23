export function createFollowService(db) {
  return {
    async request(followerId, followingId, privateTarget) {
      if (!followerId || !followingId || followerId === followingId) throw new Error('INVALID_FOLLOW');
      return db.follow.upsert({ where: { followerId_followingId: { followerId, followingId } }, update: {}, create: { followerId, followingId, status: privateTarget ? 'PENDING' : 'ACCEPTED' } });
    },
    async remove(followerId, followingId) { return db.follow.delete({ where: { followerId_followingId: { followerId, followingId } } }); },
    async decide(followerId, followingId, accepted) {
      return db.follow.update({ where: { followerId_followingId: { followerId, followingId } }, data: { status: accepted ? 'ACCEPTED' : 'REJECTED' } });
    },
  };
}
