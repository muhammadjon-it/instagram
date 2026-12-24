import { forbidden, invalid, notFound } from "../utils/errors.js";

const languages = new Set(["tg", "ru", "en"]);
const toProfile = (row, viewerId) => ({
  accountId: row.accountId,
  displayName: row.displayName,
  bio: row.bio,
  avatarMediaId: row.avatarMediaId,
  ...(row.accountId === viewerId ? { language: row.language } : {}),
});

export function createProfileService(db) {
  return {
    async get(accountId, viewerId) {
      const row = await db.profile.findUnique({ where: { accountId } });
      if (!row) throw notFound();
      return toProfile(row, viewerId);
    },
    async update(accountId, viewerId, input) {
      if (accountId !== viewerId) throw forbidden();
      const data = {};
      for (const field of ["displayName", "bio"]) {
        if (input[field] === undefined) continue;
        if (input[field] !== null && typeof input[field] !== "string")
          throw invalid(field);
        data[field] = input[field];
      }
      if (input.language !== undefined) {
        if (!languages.has(input.language)) throw invalid("language");
        data.language = input.language;
      }
      return toProfile(
        await db.profile.update({ where: { accountId }, data }),
        viewerId,
      );
    },
  };
}
