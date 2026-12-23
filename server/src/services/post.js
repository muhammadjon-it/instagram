export function createPostService(db) {
  return {
    async create(authorId, caption, mediaIds = []) {
      return db.$transaction(async (tx) => tx.post.create({ data: { authorId, caption, media: { connect: mediaIds.map((id) => ({ id })) } } }));
    },
    async publish(id) { return db.post.update({ where: { id }, data: { state: 'PUBLISHED' } }); },
  };
}
