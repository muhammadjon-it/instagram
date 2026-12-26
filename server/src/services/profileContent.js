import { withTransaction } from "../db/transaction.js";
import { appError, forbidden, invalid } from "../utils/errors.js";
import { canViewAccount, remixOpen } from "./access.js";
import { inProfile } from "./collab.js";
import { afterCursor, toCursor } from "./cursor.js";
import { toMedia } from "./publication.js";
import { toGrid } from "./slideOptions.js";
import { notBlocked } from "./relations.js";

const PAGE = 24;
const MAX_PINS = 3;
const MAX_GRID = 2000;
// Reel бо Share to Feed дар ҳарду бахш аст (010-AC23).
const SECTIONS = { posts: { inFeed: true }, reels: { kind: "REEL" } };

const sectionOf = (kind) => {
  if (!Object.hasOwn(SECTIONS, kind)) throw invalid("kind");
  return SECTIONS[kind];
};
const byDate = [{ createdAt: "desc" }, { id: "desc" }];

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
  trial: row.trial,
  createdAt: row.createdAt,
  // Пости ҳаммуаллифӣ танҳо дар профили муаллифаш маҳкам аст.
  pinned: Boolean(row.pinnedAt) && row.authorId === accountId,
  media: row.media.map(toMedia),
  grid: toGrid(row),
  // Шумораи тамошоро танҳо соҳиб мегирад.
  ...(row.authorId === viewerId && { viewCount: row._count.views }),
  caption: row.caption,
  likeCount:
    row.likesHidden && row.authorId !== viewerId ? null : row._count.likes,
  liked: row.likes.length > 0,
});

const GRID_CURSOR = /^g_(\d{1,6})$/;

export function createProfileContentService(db) {
  const whereOf = (accountId, viewerId, section) => ({
    state: "PUBLISHED",
    ...section,
    AND: [remixOpen(viewerId), inProfile(accountId, viewerId)],
  });
  const pinnedOf = (accountId) => ({
    authorId: accountId,
    pinnedAt: { not: null },
  });
  const readOrder = async (client, accountId) =>
    (
      await client.profile.findUnique({
        where: { accountId },
        select: { gridOrder: true },
      })
    )?.gridOrder ?? [];
  // Нашрҳои дастӣ ҷойдодашуда аз рақами index (R-154). Ҳазфшуда ё дастнорас меафтад.
  async function placed(where, viewerId, ids, index, wanted) {
    const items = [];
    let next = index;
    while (items.length < wanted && next < ids.length) {
      const part = ids.slice(next, next + PAGE);
      const rows = await db.post.findMany({
        where: { ...where, id: { in: part } },
        include: include(viewerId),
      });
      const found = new Map(rows.map((row) => [row.id, row]));
      for (const id of part) {
        if (items.length === wanted) break;
        next += 1;
        if (found.has(id)) items.push(found.get(id));
      }
    }
    return { items, nextCursor: next < ids.length ? `g_${next}` : null };
  }
  return {
    // Саҳифаи аввал бо маводи маҳкамшуда сар мешавад, баъд аз нав ба кӯҳна.
    async list(accountId, viewerId, kind, cursor) {
      const section = sectionOf(kind);
      if (!(await canViewAccount(db, accountId, viewerId))) throw forbidden();
      const where = whereOf(accountId, viewerId, section);
      const pinnedHere = pinnedOf(accountId);
      // Тартиби дастӣ танҳо дар бахши Posts аст.
      const order = kind === "posts" ? await readOrder(db, accountId) : [];
      const [, index] = GRID_CURSOR.exec(cursor ?? "") ?? [];
      const free = { ...where, NOT: pinnedHere };
      if (index !== undefined) {
        const rest = await placed(free, viewerId, order, Number(index), PAGE);
        return {
          items: rest.items.map((row) =>
            toItem(kind, row, viewerId, accountId),
          ),
          nextCursor: rest.nextCursor,
        };
      }
      const pinned = cursor
        ? []
        : await db.post.findMany({
            where: { ...where, ...pinnedHere },
            orderBy: [{ pinnedAt: "desc" }, { id: "desc" }],
            include: include(viewerId),
          });
      const rows = await db.post.findMany({
        where: {
          ...free,
          ...(order.length && { id: { notIn: order } }),
          ...afterCursor(cursor),
        },
        orderBy: byDate,
        take: PAGE + 1,
        include: include(viewerId),
      });
      const page = rows.slice(0, PAGE);
      const more = rows.length > PAGE;
      const rest =
        more || !order.length
          ? { items: [], nextCursor: null }
          : await placed(free, viewerId, order, 0, PAGE - page.length);
      return {
        items: [...pinned, ...page, ...rest.items].map((row) =>
          toItem(kind, row, viewerId, accountId),
        ),
        nextCursor: more
          ? toCursor(page.at(-1), page.at(-1).id)
          : rest.nextCursor,
      };
    },
    // ids: нашрҳои дидаи соҳиб бо тартиби нав. Дигарон ҷойи худро нигоҳ медоранд.
    async arrange(accountId, viewerId, ids) {
      if (accountId !== viewerId) throw forbidden();
      if (
        !Array.isArray(ids) ||
        !ids.every((id) => typeof id === "string") ||
        new Set(ids).size !== ids.length ||
        ids.length > MAX_GRID
      )
        throw invalid("ids");
      return withTransaction(db, async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "Account" WHERE "id" = ${accountId} FOR NO KEY UPDATE`;
        const rows = await tx.post.findMany({
          where: {
            ...whereOf(accountId, viewerId, SECTIONS.posts),
            NOT: pinnedOf(accountId),
          },
          orderBy: byDate,
          select: { id: true },
        });
        const all = rows.map((row) => row.id);
        const old = await readOrder(tx, accountId);
        const known = new Set(all);
        if (!ids.every((id) => known.has(id))) throw forbidden();
        const placedIds = new Set(old);
        const current = [
          ...all.filter((id) => !placedIds.has(id)),
          ...old.filter((id) => known.has(id)),
        ];
        const moved = new Set(ids);
        const queue = [...ids];
        const gridOrder = current.map((id) =>
          moved.has(id) ? queue.shift() : id,
        );
        await tx.profile.update({ where: { accountId }, data: { gridOrder } });
        return { arranged: true };
      });
    },
    // «Аз рӯйи сана».
    async byDate(accountId, viewerId) {
      if (accountId !== viewerId) throw forbidden();
      await db.profile.update({
        where: { accountId },
        data: { gridOrder: [] },
      });
      return { arranged: false };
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
