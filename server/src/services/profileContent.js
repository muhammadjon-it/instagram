import { withTransaction } from "../db/transaction.js";
import { appError, forbidden, invalid } from "../utils/errors.js";
import { canViewAccount } from "./access.js";
import { afterCursor, toCursor } from "./cursor.js";
import { toMedia } from "./publication.js";
import { notBlocked } from "./relations.js";

const PAGE = 24;
const MAX_PINS = 3;
const MODELS = { posts: "post", reels: "reel" };

const modelOf = (kind) => {
  if (!Object.hasOwn(MODELS, kind)) throw invalid("kind");
  return MODELS[kind];
};
const order = [{ createdAt: "desc" }, { id: "desc" }];

const include = (model, viewerId) =>
  model === "post"
    ? {
        media: { orderBy: { position: "asc" } },
        _count: {
          select: { likes: { where: { account: notBlocked(viewerId) } } },
        },
        likes: { where: { accountId: viewerId }, select: { id: true } },
      }
    : { media: true };
// likeCount null: муаллиф шумораро пинҳон кардааст (006-AC39).
const toItem = (kind, row, viewerId) => ({
  id: row.id,
  kind,
  createdAt: row.createdAt,
  pinned: Boolean(row.pinnedAt),
  media: [row.media].flat().map(toMedia),
  // Шумораи тамошоро танҳо соҳиб мегирад.
  ...(row.authorId === viewerId && { viewCount: row.viewCount }),
  ...(kind === "posts"
    ? {
        caption: row.caption,
        likeCount:
          row.likesHidden && row.authorId !== viewerId
            ? null
            : row._count.likes,
        liked: row.likes.length > 0,
      }
    : {}),
});

export function createProfileContentService(db) {
  return {
    // Саҳифаи аввал бо маводи маҳкамшуда сар мешавад, баъд аз нав ба кӯҳна.
    async list(accountId, viewerId, kind, cursor) {
      const model = modelOf(kind);
      if (!(await canViewAccount(db, accountId, viewerId))) throw forbidden();
      const where = { authorId: accountId, state: "PUBLISHED" };
      const pinned = cursor
        ? []
        : await db[model].findMany({
            where: { ...where, pinnedAt: { not: null } },
            orderBy: [{ pinnedAt: "desc" }, { id: "desc" }],
            include: include(model, viewerId),
          });
      const rows = await db[model].findMany({
        where: {
          ...where,
          pinnedAt: null,
          ...afterCursor(cursor),
        },
        orderBy: order,
        take: PAGE + 1,
        include: include(model, viewerId),
      });
      const page = rows.slice(0, PAGE);
      return {
        items: [...pinned, ...page].map((row) => toItem(kind, row, viewerId)),
        nextCursor:
          rows.length > PAGE ? toCursor(page.at(-1), page.at(-1).id) : null,
      };
    },
    // Ҷамъан то 3 пост ва Reel (R-122). Қулфи ҳисоб намегузорад, ки ду пахши ҳамзамон аз ҳад гузаранд.
    async pin(accountId, viewerId, kind, id, pinned) {
      const model = modelOf(kind);
      if (accountId !== viewerId) throw forbidden();
      return withTransaction(db, async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "Account" WHERE "id" = ${accountId} FOR NO KEY UPDATE`;
        const row = await tx[model].findUnique({ where: { id } });
        if (row?.authorId !== viewerId || row.state !== "PUBLISHED")
          throw forbidden();
        if (pinned && !row.pinnedAt) {
          const where = { authorId: accountId, pinnedAt: { not: null } };
          const count =
            (await tx.post.count({ where })) + (await tx.reel.count({ where }));
          if (count >= MAX_PINS) throw appError(409, "PIN_LIMIT");
        }
        if (pinned !== Boolean(row.pinnedAt))
          await tx[model].update({
            where: { id },
            data: { pinnedAt: pinned ? new Date() : null },
          });
        return { id, kind, pinned };
      });
    },
  };
}
