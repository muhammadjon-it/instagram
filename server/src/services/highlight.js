import { withTransaction } from "../db/transaction.js";
import { appError, forbidden, invalid } from "../utils/errors.js";
import { canViewAccount } from "./access.js";
import { readRequired } from "./caption.js";
import { storyInclude, toStories } from "./story.js";
import { viewableStories } from "./storyAccess.js";

const MAX_NAME = 15;
const MAX_STORIES = 100;
const readName = (name) =>
  readRequired(name, "name", MAX_NAME).replace(/\s+/g, " ");

function readIds(value) {
  if (
    !Array.isArray(value) ||
    !value.every((id) => typeof id === "string" && id)
  )
    throw invalid("storyIds");
  const ids = [...new Set(value)];
  if (ids.length > MAX_STORIES) throw appError(409, "HIGHLIGHT_FULL");
  return ids;
}

// Cover аз Story: акси худаш ё акси пости дохилӣ, агар он барои бинанда кушода бошад.
const coverOf = (story) => story?.media ?? story?.post?.media ?? null;
const oldestFirst = [{ story: { publishedAt: "asc" } }, { storyId: "asc" }];

export function createHighlightService(db) {
  // Танҳо Stories-и барои бинанда дастрас. Highlight-и бе онҳо барои ӯ вуҷуд надорад (008-AC43).
  const open = (viewerId) => ({ story: viewableStories(viewerId) });

  const requireOwnStories = async (tx, accountId, ids) => {
    const count = await tx.story.count({
      where: { id: { in: ids }, authorId: accountId, state: "PUBLISHED" },
    });
    if (count !== ids.length) throw forbidden();
  };
  const readCover = (value, ids) => {
    if (value === undefined || value === null) return null;
    if (!ids.includes(value)) throw invalid("coverStoryId");
    return value;
  };
  // Ду тағйири ҳамзамон пайи ҳам мераванд.
  const lockOwn = async (tx, accountId, id) => {
    const [row] =
      await tx.$queryRaw`SELECT "id", "accountId", "coverStoryId" FROM "Highlight" WHERE "id" = ${id} FOR UPDATE`;
    if (row?.accountId !== accountId) throw forbidden();
    return row;
  };

  async function get(client, viewerId, id) {
    const row = await client.highlight.findUnique({
      where: { id },
      include: {
        items: {
          where: open(viewerId),
          orderBy: oldestFirst,
          include: { story: { include: storyInclude } },
        },
      },
    });
    if (!row?.items.length) throw forbidden();
    const isOwner = row.accountId === viewerId;
    return {
      id: row.id,
      accountId: row.accountId,
      name: row.name,
      ...(isOwner && { coverStoryId: row.coverStoryId }),
      stories: await toStories(
        client,
        viewerId,
        row.items.map((item) => item.story),
      ),
    };
  }

  return {
    get: (viewerId, id) => get(db, viewerId, id),
    async list(viewerId, accountId) {
      if (typeof accountId !== "string" || !accountId)
        throw invalid("accountId");
      if (!(await canViewAccount(db, accountId, viewerId))) throw forbidden();
      const rows = await db.highlight.findMany({
        where: { accountId, items: { some: open(viewerId) } },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        include: {
          items: {
            where: open(viewerId),
            orderBy: oldestFirst,
            take: 1,
            include: { story: { include: storyInclude } },
          },
        },
      });
      // Cover-и интихобшуда танҳо вақте, ки худи он Story барои бинанда кушода аст.
      const chosen = await db.story.findMany({
        where: {
          AND: [
            { id: { in: rows.map((row) => row.coverStoryId).filter(Boolean) } },
            viewableStories(viewerId),
          ],
        },
        include: storyInclude,
      });
      const covers = await toStories(db, viewerId, [
        ...chosen,
        ...rows.map((row) => row.items[0].story),
      ]);
      const cover = (id) => covers.find((story) => story.id === id);
      return {
        highlights: rows.map((row) => ({
          id: row.id,
          name: row.name,
          cover: coverOf(
            cover(row.coverStoryId) ?? cover(row.items[0].storyId),
          ),
        })),
      };
    },
    async create(accountId, input) {
      const name = readName(input.name);
      const ids = readIds(input.storyIds);
      if (!ids.length) throw invalid("storyIds", "REQUIRED");
      const coverStoryId = readCover(input.coverStoryId, ids);
      return withTransaction(db, async (tx) => {
        await requireOwnStories(tx, accountId, ids);
        const { id } = await tx.highlight.create({
          data: {
            accountId,
            name,
            coverStoryId,
            items: { create: ids.map((storyId) => ({ storyId })) },
          },
        });
        return get(tx, accountId, id);
      });
    },
    // storyIds рӯйхати пурраи нав аст. Рӯйхати холӣ Highlight-ро нест мекунад.
    async update(accountId, id, input) {
      const name = input.name === undefined ? undefined : readName(input.name);
      return withTransaction(db, async (tx) => {
        const row = await lockOwn(tx, accountId, id);
        const ids =
          input.storyIds === undefined
            ? (
                await tx.highlightItem.findMany({ where: { highlightId: id } })
              ).map((item) => item.storyId)
            : readIds(input.storyIds);
        if (!ids.length) {
          await tx.highlight.delete({ where: { id } });
          return { id, deleted: true };
        }
        const coverStoryId =
          input.coverStoryId !== undefined
            ? readCover(input.coverStoryId, ids)
            : ids.includes(row.coverStoryId)
              ? row.coverStoryId
              : null;
        if (input.storyIds !== undefined) {
          await requireOwnStories(tx, accountId, ids);
          await tx.highlightItem.deleteMany({
            where: { highlightId: id, storyId: { notIn: ids } },
          });
          await tx.highlightItem.createMany({
            data: ids.map((storyId) => ({ highlightId: id, storyId })),
            skipDuplicates: true,
          });
        }
        await tx.highlight.update({
          where: { id },
          data: { name, coverStoryId },
        });
        return get(tx, accountId, id);
      });
    },
    async remove(accountId, id) {
      await withTransaction(db, async (tx) => {
        await lockOwn(tx, accountId, id);
        await tx.highlight.delete({ where: { id } });
      });
      return { id, deleted: true };
    },
  };
}
