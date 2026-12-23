const languages = new Set(['tg', 'ru', 'en']);

export function createProfileService(db) {
  return {
    async get(accountId) { return db.profile.findUnique({ where: { accountId } }); },
    async update(accountId, input) {
      if (input.language && !languages.has(input.language)) throw new Error('INVALID_LANGUAGE');
      return db.profile.update({ where: { accountId }, data: { ...(input.displayName !== undefined ? { displayName: input.displayName } : {}), ...(input.bio !== undefined ? { bio: input.bio } : {}), ...(input.language ? { language: input.language } : {}) } });
    },
  };
}
