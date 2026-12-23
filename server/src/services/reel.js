export function createReelService(db) {
  return {
    async create(authorId, mediaId) { return db.reel.create({ data: { authorId, mediaId, state: 'PROCESSING' } }); },
  };
}
