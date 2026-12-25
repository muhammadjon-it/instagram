import { remixOpen } from "./access.js";
import { visibleAccount } from "./accountState.js";
import { afterCursor, beforeCursor, toCursor } from "./cursor.js";
import { withExtras } from "./postExtras.js";
import { postInclude, toPostDto } from "./publication.js";

const PAGE = 10;
const DATE = "publishedAt";

// Лентаи Following (R-007): обунаи қабулшуда, бе муаллифоне, ки постҳояшон хомӯш карда шудаанд (R-123).
// Block обунаро мебардорад, пас онро алоҳида санҷидан лозим нест.
// Reel танҳо бо Share to Feed меояд (010-AC23).
const visibleTo = (accountId) => ({
  ...remixOpen(accountId),
  inFeed: true,
  state: "PUBLISHED",
  publishedAt: { not: null },
  authorId: { not: accountId },
  hiddenFor: { none: { accountId } },
  author: {
    ...visibleAccount,
    followers: { some: { followerId: accountId, status: "ACCEPTED" } },
    restrictedBy: { none: { ownerId: accountId, mutedPosts: true } },
  },
});

export async function readFeed(db, accountId, cursor) {
  const rows = await db.post.findMany({
    where: { AND: [visibleTo(accountId), afterCursor(cursor, "id", DATE)] },
    orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
    take: PAGE + 1,
    include: postInclude,
  });
  const page = rows.slice(0, PAGE);
  const cursorOf = (row) => toCursor(row, row.id, DATE);
  return {
    posts: await withExtras(db, accountId, page.map(toPostDto)),
    nextCursor: rows.length > PAGE ? cursorOf(page.at(-1)) : null,
    topCursor: page.length ? cursorOf(page[0]) : null,
  };
}

// Оё болотар аз cursor пости нав ҳаст? Бе cursor лента холӣ буд. Пости аз бойгонӣ баргашта нав нест.
export async function hasNewPosts(db, accountId, cursor) {
  const found = await db.post.findFirst({
    where: {
      AND: [
        visibleTo(accountId),
        { restoredAt: null },
        beforeCursor(cursor, "id", DATE),
      ],
    },
    select: { id: true },
  });
  return { hasNew: Boolean(found) };
}
