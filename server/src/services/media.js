export function createMediaService(db) {
  return {
    async create(ownerId, metadata) {
      return db.media.create({ data: { ownerId, objectKey: metadata.objectKey, mimeType: metadata.mimeType, byteSize: metadata.byteSize, durationMs: metadata.durationMs, state: 'PROCESSING' } });
    },
    async markState(id, state) { return db.media.update({ where: { id }, data: { state } }); },
  };
}
