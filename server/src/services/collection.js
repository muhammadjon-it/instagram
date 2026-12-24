import { withTransaction } from "../db/transaction.js";
import { forbidden } from "../utils/errors.js";
import { readRequired } from "./caption.js";
import { createSaveService } from "./save.js";

const MAX_NAME = 50;
const readName = ({ name }) =>
  readRequired(name, "name", MAX_NAME).replace(/\s+/g, " ");
const toCollection = ({ id, name, _count }) => ({
  id,
  name,
  count: _count.items,
});
const include = { _count: { select: { items: true } } };

// Маҷмуаи бегона ва мавҷуднабуда як хел рад мешаванд.
export function createCollectionService(db) {
  const own = async (tx, id, accountId) => {
    if (!(await tx.collection.findFirst({ where: { id, accountId } })))
      throw forbidden();
  };
  return {
    // postId: дар кадом маҷмуаҳо ҳамин пост ҳаст.
    async list(accountId, postId) {
      const rows = await db.collection.findMany({
        where: { accountId },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        include: {
          ...include,
          ...(postId && {
            items: { where: { postId }, select: { postId: true } },
          }),
        },
      });
      return {
        collections: rows.map((row) => ({
          ...toCollection(row),
          ...(postId && { hasPost: row.items.length > 0 }),
        })),
      };
    },
    async create(accountId, input) {
      return toCollection(
        await db.collection.create({
          data: { accountId, name: readName(input) },
          include,
        }),
      );
    },
    async rename(id, accountId, input) {
      await own(db, id, accountId);
      return toCollection(
        await db.collection.update({
          where: { id },
          data: { name: readName(input) },
          include,
        }),
      );
    },
    async remove(id, accountId) {
      const { count } = await db.collection.deleteMany({
        where: { id, accountId },
      });
      if (!count) throw forbidden();
      return { id };
    },
    // Пост ҳамзамон ба All Posts низ медарояд.
    async addPost(id, accountId, postId) {
      return withTransaction(db, async (tx) => {
        await own(tx, id, accountId);
        await createSaveService(tx).add(postId, accountId);
        await tx.collectionItem.createMany({
          data: [{ collectionId: id, accountId, postId }],
          skipDuplicates: true,
        });
        return { id, postId, hasPost: true };
      });
    },
    async removePost(id, accountId, postId) {
      await own(db, id, accountId);
      await db.collectionItem.deleteMany({
        where: { collectionId: id, postId },
      });
      return { id, postId, hasPost: false };
    },
  };
}
