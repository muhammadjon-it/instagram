import { withTransaction } from "../db/transaction.js";
import { forbidden, invalid } from "../utils/errors.js";
import { viewablePosts } from "./access.js";
import { postInclude, toPostDto } from "./publication.js";
import { notBlocked } from "./relations.js";
import { readTag, tagCounts } from "./search.js";

const LIMIT = 50;
const KINDS = ["ACCOUNT", "POST", "TAG"];

// Таърихи шахсӣ (R-058): натиҷаҳои кушодашуда. Матни ҷустуҷӯ ҳеҷ гоҳ нигоҳ дошта намешавад.
export function createSearchHistoryService(db) {
  // Дастрасӣ ҳар бор аз нав санҷида мешавад (R-061).
  const findAccounts = (viewerId, ids) =>
    db.account.findMany({
      where: { id: { in: ids }, ...notBlocked(viewerId) },
      select: {
        id: true,
        username: true,
        profile: { select: { displayName: true, avatarMediaId: true } },
      },
    });
  const findPosts = (viewerId, ids) =>
    db.post.findMany({
      where: {
        AND: [{ id: { in: ids }, state: "PUBLISHED" }, viewablePosts(viewerId)],
      },
      include: postInclude,
    });

  return {
    async list(accountId) {
      const rows = await db.searchHistory.findMany({
        where: { accountId },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: LIMIT,
      });
      const keys = (kind) =>
        rows.filter((row) => row.kind === kind).map((row) => row.targetKey);
      const [people, posts, counts] = await Promise.all([
        findAccounts(accountId, keys("ACCOUNT")),
        findPosts(accountId, keys("POST")),
        tagCounts(db, accountId, keys("TAG")),
      ]);
      const history = rows.flatMap(({ id, kind, targetKey }) => {
        if (kind === "TAG")
          return [
            {
              id,
              kind,
              tag: targetKey,
              postCount: counts.get(targetKey) ?? 0,
            },
          ];
        if (kind === "POST") {
          const post = posts.find((row) => row.id === targetKey);
          if (!post) return [];
          const { caption, author, media } = toPostDto(post);
          return [
            {
              id,
              kind,
              post: {
                id: post.id,
                caption,
                username: author.username,
                media: media[0] ?? null,
              },
            },
          ];
        }
        const found = people.find((row) => row.id === targetKey);
        if (!found) return [];
        const { username, profile } = found;
        return [
          {
            id,
            kind,
            account: {
              id: found.id,
              username,
              displayName: profile?.displayName ?? null,
              avatarMediaId: profile?.avatarMediaId ?? null,
            },
          },
        ];
      });
      return { history };
    },
    // Интихоби такрорӣ ҳамон сатрро ба аввал мебарад.
    async add(accountId, { kind, target }) {
      if (!KINDS.includes(kind)) throw invalid("kind");
      if (typeof target !== "string" || !target) throw invalid("target");
      const targetKey = kind === "TAG" ? readTag(target) : target;
      if (
        (kind === "ACCOUNT" &&
          !(await findAccounts(accountId, [target])).length) ||
        (kind === "POST" && !(await findPosts(accountId, [target])).length)
      )
        throw forbidden();
      await withTransaction(db, async (tx) => {
        await tx.searchHistory.createMany({
          data: [{ accountId, kind, targetKey }],
          skipDuplicates: true,
        });
        await tx.searchHistory.updateMany({
          where: { accountId, kind, targetKey },
          data: { createdAt: new Date() },
        });
        const old = await tx.searchHistory.findMany({
          where: { accountId },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          skip: LIMIT,
          select: { id: true },
        });
        if (old.length)
          await tx.searchHistory.deleteMany({
            where: { id: { in: old.map((row) => row.id) } },
          });
      });
      return { ok: true };
    },
    async remove(accountId, id) {
      const { count } = await db.searchHistory.deleteMany({
        where: { id, accountId },
      });
      if (!count) throw forbidden();
      return { id };
    },
    async clear(accountId) {
      await db.searchHistory.deleteMany({ where: { accountId } });
      return { ok: true };
    },
  };
}
