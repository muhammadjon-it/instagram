import { forbidden, invalid } from "../utils/errors.js";
import { viewablePosts } from "./access.js";
import { withExtras } from "./postExtras.js";
import { postInclude, toPostDto } from "./publication.js";
import { afterCursor, toCursor } from "./cursor.js";

const PAGE = 24;
// Видео «то охир» дида шуд: камераҳо ва браузерҳо кадрҳои охирро на ҳамеша медиҳанд.
const FULL = 0.95;

const readDate = (value, field) => {
  if (value === undefined || value === "") return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw invalid(field);
  return date;
};

export function createViewService(db) {
  return {
    // Як сатр барои ҳар оғози навозиш ё намоиши акс, аз ҷумла такрор (R-023). Тамошои муаллиф ҳисоб намешавад.
    async start(accountId, postId) {
      const post = await db.post.findFirst({
        where: {
          AND: [{ id: postId, state: "PUBLISHED" }, viewablePosts(accountId)],
        },
        select: { authorId: true },
      });
      if (!post) throw forbidden();
      if (post.authorId === accountId) return { viewId: null };
      const { id } = await db.postView.create({ data: { accountId, postId } });
      return { viewId: id };
    },
    // Вақти тамошо танҳо зиёд мешавад ва аз дарозии видео намегузарад.
    async progress(accountId, id, watchedMs) {
      if (!Number.isInteger(watchedMs) || watchedMs < 0)
        throw invalid("watchedMs");
      const view = await db.postView.findUnique({
        where: { id },
        include: { post: { select: { media: { take: 1 } } } },
      });
      if (view?.accountId !== accountId) throw forbidden();
      const length = view.post.media[0]?.durationMs ?? 0;
      const watched = Math.min(length, Math.max(view.watchedMs, watchedMs));
      const completed = length > 0 && watched >= length * FULL;
      await db.postView.update({
        where: { id },
        data: { watchedMs: watched, completed },
      });
      return { viewId: id, watchedMs: watched, completed };
    },
    // Watch History (R-088): ҳар Reel як бор, бо вақти тамошои охирин. Постҳо ба он намедароянд.
    async history(accountId, { from, to, author, cursor }) {
      const createdAt = {
        gte: readDate(from, "from"),
        lt: readDate(to, "to"),
      };
      if (
        author !== undefined &&
        (typeof author !== "string" || author.length > 100)
      )
        throw invalid("author");
      const name = author?.trim().replace(/^@/, "").toLowerCase();
      const after = afterCursor(cursor, "postId", "createdAt");
      const rows = await db.postView.groupBy({
        by: ["postId"],
        where: {
          accountId,
          historyHidden: false,
          createdAt,
          post: {
            AND: [
              { kind: "REEL", state: "PUBLISHED" },
              viewablePosts(accountId),
              name
                ? {
                    author: {
                      username: { contains: name.replace(/[\\%_]/g, "\\$&") },
                    },
                  }
                : {},
            ],
          },
        },
        _max: { createdAt: true },
        ...(after.OR && {
          having: {
            OR: after.OR.map(({ createdAt: at, postId }) => ({
              createdAt: { _max: at instanceof Date ? { equals: at } : at },
              ...(postId && { postId }),
            })),
          },
        }),
        orderBy: [{ _max: { createdAt: "desc" } }, { postId: "desc" }],
        take: PAGE + 1,
      });
      const page = rows.slice(0, PAGE).map((row) => ({
        postId: row.postId,
        createdAt: row._max.createdAt,
      }));
      const found = await db.post.findMany({
        where: { id: { in: page.map((row) => row.postId) } },
        include: postInclude,
      });
      const reels = await withExtras(db, accountId, found.map(toPostDto));
      return {
        items: page.map(({ postId, createdAt: viewedAt }) => ({
          viewedAt,
          reel: reels.find(({ id }) => id === postId),
        })),
        nextCursor:
          rows.length > PAGE ? toCursor(page.at(-1), page.at(-1).postId) : null,
      };
    },
    // Сатр мемонад, то омори муаллиф кам нашавад (010-AC35).
    async clear(accountId, postId) {
      await db.postView.updateMany({
        where: {
          accountId,
          ...(postId && { postId }),
          historyHidden: false,
          post: { kind: "REEL" },
        },
        data: { historyHidden: true },
      });
      return { cleared: true };
    },
  };
}
