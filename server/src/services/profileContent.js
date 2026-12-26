import { withTransaction } from "../db/transaction.js";
import { appError, forbidden, invalid } from "../utils/errors.js";
import { canViewAccount, remixOpen } from "./access.js";
import { inProfile } from "./collab.js";
import { afterCursor, toCursor } from "./cursor.js";
import { toMedia } from "./publication.js";
import { notBlocked } from "./relations.js";

const PAGE = 24;
const MAX_PINS = 3;
// Reel бо Share to Feed дар ҳарду бахш аст (010-AC23).
const SECTIONS = { posts: { inFeed: true }, reels: { kind: "REEL" } };

const sectionOf = (kind) => {
  if (!Object.hasOwn(SECTIONS, kind)) throw invalid("kind");
  return SECTIONS[kind];
};
const order = [{ createdAt: "desc" }, { id: "desc" }];

const include = (viewerId) => ({
  media: { orderBy: { position: "asc" } },
  _count: {
    select: {
      likes: { where: { account: notBlocked(viewerId) } },
      views: true,
    },
  },
  likes: { where: { accountId: viewerId }, select: { id: true } },
});
// likeCount null: муаллиф шумораро пинҳон кардааст (006-AC39).
const toItem = (kind, row, viewerId, accountId) => ({
  id: row.id,
  kind,
  isReel: row.kind === "REEL",
  createdAt: row.createdAt,
  // Пости ҳаммуаллифӣ танҳо дар профили муаллифаш маҳкам аст.
  pinned: Boolean(row.pinnedAt) && row.authorId === accountId,
  media: row.media.map(toMedia),
  // Шумораи тамошоро танҳо соҳиб мегирад.
  ...(row.authorId === viewerId && { viewCount: row._count.views }),
  caption: row.caption,
  likeCount:
    row.likesHidden && row.authorId !== viewerId ? null : row._count.likes,
  liked: row.likes.length > 0,
});

export function createProfileContentService(db) {
  return {
    // Саҳифаи аввал бо маводи маҳкамшуда сар мешавад, баъд аз нав ба кӯҳна.
    async list(accountId, viewerId, kind, cursor) {
      const section = sectionOf(kind);
      if (!(await canViewAccount(db, accountId, viewerId))) throw forbidden();
      const where = {
        state: "PUBLISHED",
        ...section,
        AND: [remixOpen(viewerId), inProfile(accountId, viewerId)],
      };
      const pinnedHere = { authorId: accountId, pinnedAt: { not: null } };
      const pinned = cursor
        ? []
        : await db.post.findMany({
            where: { ...where, ...pinnedHere },
            orderBy: [{ pinnedAt: "desc" }, { id: "desc" }],
            include: include(viewerId),
          });
      const rows = await db.post.findMany({
        where: {
          ...where,
          NOT: pinnedHere,
          ...afterCursor(cursor),
        },
        orderBy: order,
        take: PAGE + 1,
        include: include(viewerId),
      });
      const page = rows.slice(0, PAGE);
      return {
        items: [...pinned, ...page].map((row) =>
          toItem(kind, row, viewerId, accountId),
        ),
        nextCursor:
          rows.length > PAGE ? toCursor(page.at(-1), page.at(-1).id) : null,
      };
    },
    // Ҷамъан то 3 пост ва Reel (R-122). Қулфи ҳисоб намегузорад, ки ду пахши ҳамзамон аз ҳад гузаранд.
    async pin(accountId, viewerId, kind, id, pinned) {
      const section = sectionOf(kind);
      if (accountId !== viewerId) throw forbidden();
      return withTransaction(db, async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "Account" WHERE "id" = ${accountId} FOR NO KEY UPDATE`;
        const row = await tx.post.findFirst({ where: { id, ...section } });
        if (row?.authorId !== viewerId || row.state !== "PUBLISHED")
          throw forbidden();
        if (pinned && !row.pinnedAt) {
          const where = { authorId: accountId, pinnedAt: { not: null } };
          const count = await tx.post.count({ where });
          if (count >= MAX_PINS) throw appError(409, "PIN_LIMIT");
        }
        if (pinned !== Boolean(row.pinnedAt))
          await tx.post.update({
            where: { id },
            data: { pinnedAt: pinned ? new Date() : null },
          });
        return { id, kind, pinned };
      });
    },
  };
}
