import { withTransaction } from "../db/transaction.js";
import { appError, forbidden, invalid, notFound } from "../utils/errors.js";
import { readRequired } from "./caption.js";
import { listByName } from "./people.js";
import { notBlocked } from "./relations.js";

export const MAX_LISTS = 10;
const MAX_NAME = 30;
// Рӯйхати махсус: касоне, ки Story-и маро намебинанд (R-163).
export const HIDDEN = "story-hidden";

const connected = (ownerId) => ({
  OR: [
    { followers: { some: { followerId: ownerId, status: "ACCEPTED" } } },
    { following: { some: { followingId: ownerId, status: "ACCEPTED" } } },
  ],
});
const members = (ownerId) => ({
  where: { account: notBlocked(ownerId) },
});

// Рӯйхати интихобшуда барои Story, Note ё Instant: танҳо аз они худам ва на холӣ (R-179).
export async function requireList(tx, ownerId, listId) {
  const row =
    typeof listId === "string" &&
    (await tx.peopleList.findFirst({
      where: { id: listId, ownerId },
      include: { _count: { select: { members: members(ownerId) } } },
    }));
  if (!row) throw forbidden();
  if (!row._count.members) throw appError(409, "LIST_EMPTY");
  return row.id;
}

export function createPeopleLists(db) {
  const requireOwn = async (client, ownerId, id) => {
    const row = await client.peopleList.findFirst({ where: { id, ownerId } });
    if (!row) throw forbidden();
    return row;
  };
  const readName = (name) =>
    readRequired(name, "name", MAX_NAME).replace(/\s+/g, " ");
  const toList = ({ id, name, _count }) => ({
    id,
    name,
    count: _count.members,
  });
  const include = (ownerId) => ({
    _count: { select: { members: members(ownerId) } },
  });
  return {
    async all(ownerId) {
      const [rows, hidden] = await Promise.all([
        db.peopleList.findMany({
          where: { ownerId },
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
          include: include(ownerId),
        }),
        db.storyHidden.count({
          where: { ownerId, target: notBlocked(ownerId) },
        }),
      ]);
      return { lists: rows.map(toList), hidden };
    },
    async create(ownerId, { name }) {
      const text = readName(name);
      return withTransaction(db, async (tx) => {
        // Ду дархости ҳамзамон аз ҳадди 10 намегузаранд.
        await tx.$queryRaw`SELECT "id" FROM "Account" WHERE "id" = ${ownerId} FOR NO KEY UPDATE`;
        if ((await tx.peopleList.count({ where: { ownerId } })) >= MAX_LISTS)
          throw appError(409, "LIST_LIMIT");
        return toList(
          await tx.peopleList.create({
            data: { ownerId, name: text },
            include: include(ownerId),
          }),
        );
      });
    },
    async rename(ownerId, id, { name }) {
      const text = readName(name);
      await requireOwn(db, ownerId, id);
      return toList(
        await db.peopleList.update({
          where: { id },
          data: { name: text },
          include: include(ownerId),
        }),
      );
    },
    // Story ва Note-и бо ин рӯйхат нашршуда акнун ба касе намоён нест: listId холӣ мешавад.
    async remove(ownerId, id) {
      await requireOwn(db, ownerId, id);
      await db.peopleList.delete({ where: { id } });
      return { id };
    },
    async people(ownerId, id, { list = "members", ...query }) {
      if (!["members", "suggested"].includes(list)) throw invalid("list");
      if (id !== HIDDEN) await requireOwn(db, ownerId, id);
      const inside =
        id === HIDDEN
          ? (rule) => ({ storyHiddenBy: { [rule]: { ownerId } } })
          : (rule) => ({ inPeopleLists: { [rule]: { listId: id } } });
      return listByName(
        db,
        ownerId,
        list === "members"
          ? inside("some")
          : { ...inside("none"), ...connected(ownerId) },
        query,
      );
    },
    async set(ownerId, id, accountId, on) {
      if (accountId === ownerId) throw invalid("accountId");
      await withTransaction(db, async (tx) => {
        if (id !== HIDDEN) await requireOwn(tx, ownerId, id);
        const [model, row] =
          id === HIDDEN
            ? ["storyHidden", { ownerId, targetId: accountId }]
            : ["peopleListMember", { listId: id, accountId }];
        if (!on) return tx[model].deleteMany({ where: row });
        // Ҳамон қулфи Block (restriction.js): баъди Block узвият намемонад.
        await tx.$queryRaw`SELECT "id" FROM "Account" WHERE "id" IN (${ownerId}, ${accountId}) ORDER BY "id" FOR NO KEY UPDATE`;
        const found = await tx.account.findFirst({
          where: {
            AND: [{ id: accountId }, notBlocked(ownerId), connected(ownerId)],
          },
          select: { id: true },
        });
        if (!found) throw notFound();
        await tx[model].createMany({ data: [row], skipDuplicates: true });
      });
      return { accountId, on };
    },
  };
}

// Block: ҳарду аз рӯйхатҳои ҳамдигар мераванд.
export const dropFromLists = (tx, one, other) =>
  tx.peopleListMember.deleteMany({
    where: {
      OR: [
        { accountId: other, list: { ownerId: one } },
        { accountId: one, list: { ownerId: other } },
      ],
    },
  });
