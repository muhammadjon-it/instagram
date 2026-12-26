import { withTransaction } from "../db/transaction.js";
import { appError, forbidden } from "../utils/errors.js";
import { readRequired } from "./caption.js";
import { notify, withdraw } from "./notify.js";
import { postInclude } from "./publication.js";
import { notBlocked } from "./relations.js";
import { createSaveService } from "./save.js";
import { toPerson } from "./story.js";

const MAX_NAME = 50;
const MAX_MEMBERS = 10;
const readName = ({ name }) =>
  readRequired(name, "name", MAX_NAME).replace(/\s+/g, " ");

const person = postInclude.author;
const include = {
  _count: { select: { items: true } },
  account: person,
  members: { select: { accountId: true, status: true } },
};
// role: соҳиб, узв ё даъватшуда (018-AC18).
const toCollection = (row, viewerId) => {
  const mine = row.members.find((one) => one.accountId === viewerId);
  const joined = row.members.filter((one) => one.status === "ACCEPTED");
  const isOwner = row.accountId === viewerId;
  const invited = !isOwner && mine?.status === "PENDING";
  return {
    id: row.id,
    name: row.name,
    count: invited ? 0 : row._count.items,
    owner: toPerson(row.account),
    role: isOwner ? "OWNER" : invited ? "INVITED" : "MEMBER",
    memberCount: joined.length,
  };
};

// Маҷмуаҳое, ки корбар мебинад: худаш ва муштараки қабулкардааш (018-AC19).
export const openCollections = (accountId) => ({
  OR: [
    { accountId },
    {
      account: notBlocked(accountId),
      members: { some: { accountId, status: "ACCEPTED" } },
    },
  ],
});
export async function requireCollection(db, id, accountId) {
  const row = await db.collection.findFirst({
    where: { AND: [{ id }, openCollections(accountId)] },
  });
  if (!row) throw forbidden();
  return row;
}

// Маҷмуаи бегона ва мавҷуднабуда як хел рад мешаванд.
export function createCollectionService(db) {
  const own = async (tx, id, accountId) => {
    if (!(await tx.collection.findFirst({ where: { id, accountId } })))
      throw forbidden();
  };
  const forget = (tx, id, ownerId, accountId) =>
    withdraw(tx, {
      kind: "COLLECTION_INVITE",
      actorId: ownerId,
      recipientId: accountId,
      collectionId: id,
    });
  return {
    // postId: дар кадом маҷмуаҳо ҳамин пост ҳаст.
    async list(accountId, postId) {
      const rows = await db.collection.findMany({
        where: {
          OR: [
            ...openCollections(accountId).OR,
            {
              account: notBlocked(accountId),
              members: { some: { accountId, status: "PENDING" } },
            },
          ],
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        include: {
          ...include,
          ...(postId && {
            items: { where: { postId }, select: { accountId: true } },
          }),
        },
      });
      return {
        collections: rows.map((row) => ({
          ...toCollection(row, accountId),
          ...(postId && {
            hasPost: row.items.length > 0,
            // Иловаи узви дигарро танҳо соҳиб мегирад (018-AC19).
            canRemove:
              row.accountId === accountId ||
              row.items[0]?.accountId === accountId,
          }),
        })),
      };
    },
    async create(accountId, input) {
      return toCollection(
        await db.collection.create({
          data: { accountId, name: readName(input) },
          include,
        }),
        accountId,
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
        accountId,
      );
    },
    async remove(id, accountId) {
      return withTransaction(db, async (tx) => {
        const { count } = await tx.collection.deleteMany({
          where: { id, accountId },
        });
        if (!count) throw forbidden();
        await forget(tx, id, accountId);
        return { id };
      });
    },
    // Пост ҳамзамон ба All Posts-и худи иловакунанда низ медарояд.
    async addPost(id, accountId, postId) {
      return withTransaction(db, async (tx) => {
        await requireCollection(tx, id, accountId);
        await createSaveService(tx).add(postId, accountId);
        await tx.collectionItem.createMany({
          data: [{ collectionId: id, accountId, postId }],
          skipDuplicates: true,
        });
        return { id, postId, hasPost: true };
      });
    },
    async removePost(id, accountId, postId) {
      const row = await requireCollection(db, id, accountId);
      const { count } = await db.collectionItem.deleteMany({
        where: {
          collectionId: id,
          postId,
          ...(row.accountId !== accountId && { accountId }),
        },
      });
      if (
        !count &&
        (await db.collectionItem.count({ where: { collectionId: id, postId } }))
      )
        throw forbidden();
      return { id, postId, hasPost: false };
    },
    // Соҳиб ҳамаро, узв танҳо қабулкардагонро мебинад.
    async members(id, accountId) {
      const row = await requireCollection(db, id, accountId);
      const rows = await db.collectionMember.findMany({
        where: {
          collectionId: id,
          account: notBlocked(accountId),
          ...(row.accountId !== accountId && { status: "ACCEPTED" }),
        },
        orderBy: [{ createdAt: "asc" }, { accountId: "asc" }],
        include: { account: person },
      });
      return {
        members: rows.map(({ account, status }) => ({
          ...toPerson(account),
          status,
        })),
      };
    },
    // Дӯст: ҳисобе, ки соҳиб обунаи ӯст, бе Block (018-AC18).
    async invite(id, ownerId, accountId) {
      return withTransaction(db, async (tx) => {
        // Қулф намегузорад, ки ду даъвати ҳамзамон аз ҳад гузаранд.
        await tx.$queryRaw`SELECT "id" FROM "Collection" WHERE "id" = ${id} FOR UPDATE`;
        await own(tx, id, ownerId);
        const friend = await tx.account.count({
          where: {
            AND: [
              { id: accountId },
              notBlocked(ownerId),
              {
                followers: {
                  some: { followerId: ownerId, status: "ACCEPTED" },
                },
              },
            ],
          },
        });
        if (!friend) throw appError(409, "FRIEND_REQUIRED");
        const others = await tx.collectionMember.count({
          where: { collectionId: id, accountId: { not: accountId } },
        });
        if (others >= MAX_MEMBERS) throw appError(409, "COLLECTION_FULL");
        const { count } = await tx.collectionMember.createMany({
          data: [{ collectionId: id, accountId }],
          skipDuplicates: true,
        });
        if (count)
          await notify(tx, accountId, {
            kind: "COLLECTION_INVITE",
            actorId: ownerId,
            collectionId: id,
          });
        return { id, accountId };
      });
    },
    async accept(id, accountId) {
      const { count } = await db.collectionMember.updateMany({
        where: {
          collectionId: id,
          accountId,
          collection: { account: notBlocked(accountId) },
        },
        data: { status: "ACCEPTED" },
      });
      if (!count) throw forbidden();
      return { id, accountId };
    },
    // Соҳиб узвро хориҷ мекунад ё узв худаш мебарояд. Баъди ин Collection барояш пӯшида аст (018-AC20).
    async dismiss(id, viewerId, accountId) {
      return withTransaction(db, async (tx) => {
        const { count } = await tx.collectionMember.deleteMany({
          where: {
            collectionId: id,
            accountId,
            ...(viewerId !== accountId && {
              collection: { accountId: viewerId },
            }),
          },
        });
        if (!count) throw forbidden();
        await forget(tx, id, undefined, accountId);
        return { id, accountId };
      });
    },
  };
}
