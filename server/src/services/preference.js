import { forbidden, invalid } from "../utils/errors.js";
import { viewablePosts } from "./access.js";
import { afterCursor, toCursor } from "./cursor.js";
import { readPublication } from "./publication.js";
import { loadPosts } from "./recommend.js";
import { notBlocked } from "./relations.js";

const KINDS = ["INTERESTED", "NOT_INTERESTED"];
const PAGE = 24;
// Рӯйхатҳои Settings → Content Preferences (R-127).
const POST_LISTS = {
  interested: ["postPreference", { kind: "INTERESTED" }],
  "not-interested": ["postPreference", { kind: "NOT_INTERESTED" }],
  hidden: ["hiddenPost", {}],
};

// Танзими тавсияҳо (R-069). Як ҷавоб барои як мавод: дуюмаш якумро иваз мекунад.
export function createPreferenceService(db) {
  return {
    async set(accountId, postId, kind) {
      if (!KINDS.includes(kind)) throw invalid("kind");
      await readPublication(db, postId, accountId);
      await db.postPreference.upsert({
        where: { accountId_postId: { accountId, postId } },
        create: { accountId, postId, kind },
        update: { kind, createdAt: new Date() },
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
    async list(accountId, { list, cursor }) {
      if (list === "accounts") return this.accounts(accountId, cursor);
      if (!Object.hasOwn(POST_LISTS, list ?? "")) throw invalid("list");
      const [model, where] = POST_LISTS[list];
      const rows = await db[model].findMany({
        where: { accountId, ...where, ...afterCursor(cursor, "postId") },
        orderBy: [{ createdAt: "desc" }, { postId: "desc" }],
        take: PAGE + 1,
        select: { postId: true, createdAt: true },
      });
      const page = rows.slice(0, PAGE);
      const posts = await loadPosts(
        db,
        accountId,
        viewablePosts(accountId),
        page.map((row) => row.postId),
      );
      return {
        // Посте, ки дигар дастрас нест, бе мазмун мемонад, то интихобро бекор кардан мумкин бошад.
        items: page.map(({ postId }) => ({
          id: postId,
          post: posts.find((post) => post.id === postId) ?? null,
        })),
        nextCursor:
          rows.length > PAGE ? toCursor(page.at(-1), page.at(-1).postId) : null,
      };
    },
    async accounts(ownerId, cursor) {
      const rows = await db.suggestionBlock.findMany({
        where: {
          ownerId,
          target: notBlocked(ownerId),
          ...afterCursor(cursor, "targetId"),
        },
        orderBy: [{ createdAt: "desc" }, { targetId: "desc" }],
        take: PAGE + 1,
        select: {
          createdAt: true,
          targetId: true,
          target: {
            select: {
              id: true,
              username: true,
              profile: { select: { displayName: true, avatarMediaId: true } },
            },
          },
        },
      });
      const page = rows.slice(0, PAGE);
      return {
        items: page.map(({ target }) => ({
          id: target.id,
          account: {
            id: target.id,
            username: target.username,
            displayName: target.profile?.displayName ?? null,
            avatarMediaId: target.profile?.avatarMediaId ?? null,
          },
        })),
        nextCursor:
          rows.length > PAGE
            ? toCursor(page.at(-1), page.at(-1).targetId)
            : null,
      };
    },
    // Reset (R-074): сатрҳо мемонанд, вале амалҳои пеш аз ин лаҳза дигар хол намедиҳанд.
    async reset(accountId) {
      const tasteSince = new Date();
      await db.account.update({
        where: { id: accountId },
        data: { tasteSince },
      });
      return { reset: true };
    },
  };
}
