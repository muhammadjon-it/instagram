import { invalid } from "../utils/errors.js";
import { remixOpen } from "./access.js";
import { visibleAccount } from "./accountState.js";
import { afterCursor, beforeCursor, toCursor } from "./cursor.js";
import { withExtras } from "./postExtras.js";
import { postInclude, toPostDto } from "./publication.js";
import { compareRanks, rankPosts } from "./recommend.js";

const PAGE = 10;
const DATE = "publishedAt";

// Қисми обунаҳо (R-007): обунаи қабулшуда, бе муаллифоне, ки постҳояшон хомӯш карда шудаанд (R-123).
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

// Баъди ҳар 2–3 пости обунаҳо як тавсия (012-AC1).
const PATTERN = "FFRFFFR";
const END = "end";
// Ҷойи охирин дар ҳарду манбаъ: қадам~лаҳзаи саҳифаи аввал~обунаҳо~тавсияҳо~муаллифи охирин.
const CURSOR =
  /^([0-6])~(\d{1,15})~(end|(?:\d{1,15}_\w{1,100})?)~(end|(?:\d{1,4}_\d{1,16}_\w{1,100})?)~(\w{0,100})$/;

function readCursor(value) {
  if (value === undefined || value === "")
    return { step: 0, at: Date.now(), followed: "", ranked: "", last: "" };
  const [, step, at, followed, ranked, last] = CURSOR.exec(value) ?? [];
  if (!step) throw invalid("cursor");
  return { step: Number(step), at: Number(at), followed, ranked, last };
}
function afterRank(rows, cursor) {
  if (!cursor) return rows;
  const [, round, authorScore, authorId] = /^(\d+)_(\d+)_(\w+)$/.exec(cursor);
  const place = {
    round: Number(round),
    authorScore: Number(authorScore),
    authorId,
  };
  return rows.filter(
    (row) =>
      (row.round !== place.round || row.authorId !== authorId) &&
      compareRanks(place, row) < 0,
  );
}

// Пости навбатии обунаҳо: навтарин аз муаллифи дигар, то ду пости як ҳисоб паси ҳам наоянд.
// Агар як муаллиф зиёда аз нисфи боқимондаро дошта бошад, аввал ӯ, вагарна дар охир постҳояш паси ҳам мемонанд.
function takeNext(rows, last) {
  // Аввали лента ҳамеша навтарин пост аст.
  if (!last) return rows.shift();
  const others = rows.filter((row) => row.authorId !== last);
  const next =
    others.find(
      ({ authorId }) =>
        rows.filter((row) => row.authorId === authorId).length >
        rows.length / 2,
    ) ??
    others[0] ??
    rows[0];
  rows.splice(rows.indexOf(next), 1);
  return next;
}

// Home: постҳои обунаҳо аз нав ба кӯҳна ва дар байни онҳо тавсияҳо, баъди тамом шудани обунаҳо танҳо тавсияҳо.
export async function readFeed(db, accountId, value) {
  const cursor = readCursor(value);
  const [followed, ranked] = await Promise.all([
    cursor.followed === END
      ? []
      : db.post.findMany({
          where: {
            AND: [
              visibleTo(accountId),
              afterCursor(cursor.followed, "id", DATE),
            ],
          },
          orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
          take: PAGE + 1,
          select: { id: true, authorId: true, publishedAt: true },
        }),
    cursor.ranked === END
      ? []
      : rankPosts(db, accountId, new Date(cursor.at)).then((rows) =>
          afterRank(rows, cursor.ranked),
        ),
  ]);
  const kinds = [];
  let { step } = cursor;
  let taken = 0;
  while (kinds.length < Math.min(PAGE, followed.length + ranked.length)) {
    const others = kinds.length - taken;
    const wanted = PATTERN[step] === "F";
    const isFollowed = wanted
      ? taken < followed.length
      : others >= ranked.length;
    kinds.push(isFollowed);
    taken += Number(isFollowed);
    step = (step + 1) % PATTERN.length;
  }
  const mine = followed.slice(0, taken);
  const suggested = ranked.slice(0, kinds.length - taken);
  const lastRank = suggested.at(-1);
  const rest = [...mine];
  const others = suggested.values();
  let { last } = cursor;
  const page = kinds.map((isFollowed) => {
    const row = isFollowed ? takeNext(rest, last) : others.next().value;
    last = row.authorId;
    return row;
  });

  const rows = await db.post.findMany({
    where: { id: { in: page.map((row) => row.id) } },
    include: postInclude,
  });
  const byId = new Map(rows.map((row) => [row.id, row]));
  // Пост дар байни ду дархост нест шуда метавонад.
  const posts = await withExtras(
    db,
    accountId,
    page.flatMap(({ id }) => (byId.has(id) ? toPostDto(byId.get(id)) : [])),
  );
  const isSuggested = new Set(suggested.map((row) => row.id));
  const cursorOf = (row) => toCursor(row, row.id, DATE);
  const next = [
    step,
    cursor.at,
    taken === followed.length
      ? END
      : mine.length
        ? cursorOf(mine.at(-1))
        : cursor.followed,
    suggested.length === ranked.length
      ? END
      : lastRank
        ? `${lastRank.round}_${lastRank.authorScore}_${lastRank.authorId}`
        : cursor.ranked,
    last,
  ].join("~");
  return {
    posts: posts.map((post) =>
      isSuggested.has(post.id)
        ? { ...post, suggested: true, followStatus: null }
        : post,
    ),
    nextCursor: kinds.length < followed.length + ranked.length ? next : null,
    topCursor: mine.length ? cursorOf(mine[0]) : null,
  };
}

// Оё болотар аз cursor пости нав ҳаст? Бе cursor дар лента пости обунаҳо набуд. Пости аз бойгонӣ баргашта нав нест.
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
