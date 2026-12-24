import { forbidden, invalid, notFound } from "../utils/errors.js";

// passwordHash ҳеҷ гоҳ аз ин ҷо намебарояд; email ва language-ро танҳо соҳиб мебинад.
export function toAccount(row, viewerId) {
  return {
    id: row.id,
    username: row.username,
    accountType: row.accountType,
    visibility: row.visibility,
    displayName: row.profile?.displayName ?? null,
    bio: row.profile?.bio ?? null,
    avatarMediaId: row.profile?.avatarMediaId ?? null,
    ...(row.id === viewerId
      ? {
          email: row.email,
          language: row.profile?.language,
          createdAt: row.createdAt,
        }
      : {}),
  };
}

export function createAccountService(db) {
  return {
    // Route надорад: 002 онро баъди тасдиқи почта даъват мекунад.
    async create(input) {
      if (!input?.username || !input?.email || !input?.passwordHash)
        throw new Error("INVALID_ACCOUNT_INPUT");
      const row = await db.account.create({
        data: {
          username: input.username,
          email: input.email,
          passwordHash: input.passwordHash,
          profile: { create: { language: input.language ?? "tg" } },
        },
        include: { profile: true },
      });
      return toAccount(row, row.id);
    },
    async read(id, viewerId) {
      const row = await db.account.findUnique({
        where: { id },
        include: { profile: true },
      });
      if (!row) throw notFound();
      return toAccount(row, viewerId);
    },
    async setVisibility(id, viewerId, visibility) {
      if (id !== viewerId) throw forbidden();
      if (!["PUBLIC", "PRIVATE"].includes(visibility))
        throw invalid("visibility");
      return toAccount(
        await db.account.update({
          where: { id },
          data: { visibility },
          include: { profile: true },
        }),
        viewerId,
      );
    },
  };
}
