export function createStoryService(db) {
  return {
    async create(authorId, mediaId, expiresAt) { return db.story.create({ data: { authorId, mediaId, expiresAt, state: 'PROCESSING' } }); },
    async archiveExpired(now = new Date()) { return db.story.updateMany({ where: { expiresAt: { lt: now }, state: 'PUBLISHED' }, data: { state: 'ARCHIVED' } }); },
  };
}
