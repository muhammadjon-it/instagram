import { viewablePosts } from "./access.js";
import { requireCollection } from "./collection.js";
import { afterCursor, toCursor } from "./cursor.js";
import { withExtras } from "./postExtras.js";
import { postInclude, readPublication, toPostDto } from "./publication.js";

const PAGE = 24;

// Захираҳо танҳо барои худи корбар (R-045). collectionId набошад, All Posts.
export function createSaveService(db) {
  return {
    async list(accountId, { collectionId, cursor }) {
      const collection =
        collectionId && (await requireCollection(db, collectionId, accountId));
      const list = {
        orderBy: [{ createdAt: "desc" }, { postId: "desc" }],
        take: PAGE + 1,
      };
      // Дар маҷмуа захираҳои ҳамаи узвҳо меоянд, дастрасӣ ба ҳар пост поён санҷида мешавад (018-AC19).
      const rows = collection
        ? await db.collectionItem.findMany({
            where: { collectionId, ...afterCursor(cursor, "postId") },
            ...list,
          })
        : await db.save.findMany({
            where: { accountId, ...afterCursor(cursor, "postId") },
            ...list,
          });
      const page = rows.slice(0, PAGE);
      // Посте, ки ҳуқуқи диданаш гум шуд: сатр мемонад, вале танҳо бо null.
      const open = await db.post.findMany({
        where: {
          AND: [
            { id: { in: page.map((row) => row.postId) } },
            viewablePosts(accountId),
          ],
        },
        include: postInclude,
      });
      const posts = await withExtras(db, accountId, open.map(toPostDto));
      return {
        items: page.map(({ postId, createdAt, accountId: by }) => ({
          postId,
          savedAt: createdAt,
          canRemove: by === accountId || collection?.accountId === accountId,
          post: posts.find((post) => post.id === postId) ?? null,
        })),
        nextCursor:
          rows.length > PAGE ? toCursor(page.at(-1), page.at(-1).postId) : null,
      };
    },
    async add(postId, accountId) {
      await readPublication(db, postId, accountId);
      await db.save.createMany({
        data: [{ postId, accountId }],
        skipDuplicates: true,
      });
      return { postId, saved: true };
    },
    // База онро аз ҳамаи маҷмуаҳо низ мегирад.
    async remove(postId, accountId) {
      await db.save.deleteMany({ where: { postId, accountId } });
      return { postId, saved: false };
    },
  };
}
