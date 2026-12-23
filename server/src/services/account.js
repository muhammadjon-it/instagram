export function createAccountService(db) {
  return {
    async create(input) {
      if (!input?.username || !input?.email || !input?.passwordHash) throw new Error('INVALID_ACCOUNT_INPUT');
      return db.account.create({ data: { username: input.username, email: input.email, passwordHash: input.passwordHash, profile: { create: { language: input.language ?? 'tg' } } }, include: { profile: true } });
    },
    async byUsername(username) { return db.account.findUnique({ where: { username }, include: { profile: true } }); },
  };
}
