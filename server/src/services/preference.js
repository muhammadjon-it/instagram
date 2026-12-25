import { forbidden, invalid } from "../utils/errors.js";
import { readPublication } from "./publication.js";

const KINDS = ["INTERESTED", "NOT_INTERESTED"];

// Танзими тавсияҳо (R-069). Як ҷавоб барои як мавод: дуюмаш якумро иваз мекунад.
export function createPreferenceService(db) {
  return {
    async set(accountId, postId, kind) {
      if (!KINDS.includes(kind)) throw invalid("kind");
      await readPublication(db, postId, accountId);
      await db.postPreference.upsert({
        where: { accountId_postId: { accountId, postId } },
        create: { accountId, postId, kind },
        update: { kind },
      });
      return { postId, preference: kind };
    },
    async clear(accountId, postId) {
      await db.postPreference.deleteMany({ where: { accountId, postId } });
      return { postId, preference: null };
    },
    // Don't suggest this account: обуна қатъ намешавад.
    async suggest(ownerId, targetId, suggested) {
      if (ownerId === targetId) throw invalid("accountId");
      if (suggested)
        await db.suggestionBlock.deleteMany({ where: { ownerId, targetId } });
      else {
        if (!(await db.account.count({ where: { id: targetId } })))
          throw forbidden();
        await db.suggestionBlock.createMany({
          data: [{ ownerId, targetId }],
          skipDuplicates: true,
        });
      }
      return { accountId: targetId, suggested };
    },
  };
}
