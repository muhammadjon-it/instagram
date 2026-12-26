import { invalid } from "../utils/errors.js";
import { viewablePosts } from "./access.js";
import { afterCursor, toCursor } from "./cursor.js";
import { withExtras } from "./postExtras.js";
import { postInclude, toPostDto } from "./publication.js";
import { literal } from "./search.js";

const PAGE = 24;
const SUGGESTIONS = 10;

// Ҷой танҳо аз постҳое гирифта мешавад, ки бинанда мебинад: пости пӯшида ҷояшро фош намекунад (D3).
const shown = (viewerId, place) => ({
  AND: [{ place, state: "PUBLISHED" }, viewablePosts(viewerId)],
});

export async function placeNames(db, viewerId, q = "") {
  const text = typeof q === "string" ? q.trim().slice(0, 100) : "";
  const rows = await db.post.groupBy({
    by: ["place"],
    where: shown(
      viewerId,
      text ? { contains: literal(text), mode: "insensitive" } : { not: null },
    ),
    _count: { id: true },
    orderBy: [{ _count: { id: "desc" } }, { place: "asc" }],
    take: SUGGESTIONS,
  });
  return rows.map((row) => ({ name: row.place, postCount: row._count.id }));
}

export async function placePosts(db, viewerId, name, cursor) {
  if (typeof name !== "string" || !name) throw invalid("name");
  const rows = await db.post.findMany({
    where: {
      AND: [shown(viewerId, name), afterCursor(cursor, "id", "publishedAt")],
    },
    orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
    take: PAGE + 1,
    include: postInclude,
  });
  const page = rows.slice(0, PAGE);
  return {
    posts: await withExtras(db, viewerId, page.map(toPostDto)),
    nextCursor:
      rows.length > PAGE
        ? toCursor(page.at(-1), page.at(-1).id, "publishedAt")
        : null,
  };
}
