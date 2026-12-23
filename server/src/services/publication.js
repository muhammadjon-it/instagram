const transitions = {
  PROCESSING: new Set(['PUBLISHED', 'FAILED']),
  PUBLISHED: new Set(['ARCHIVED']),
  FAILED: new Set(['PROCESSING']),
  ARCHIVED: new Set(),
};

export function createPublicationService(db, model) {
  if (!['post', 'story', 'reel'].includes(model)) throw new Error('INVALID_PUBLICATION_MODEL');
  return {
    async transition(id, from, to) {
      if (!transitions[from]?.has(to)) throw new Error('INVALID_PUBLICATION_TRANSITION');
      return db[model].update({ where: { id }, data: { state: to } });
    },
  };
}
