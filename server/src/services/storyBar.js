import { invalid } from "../utils/errors.js";
import { toPerson } from "./story.js";
import { activeLives } from "./liveAccess.js";
import { activeStories, ringOf, ringSelect } from "./storyAccess.js";

const PAGE = 20;
const timeOf = (row) => (row.publishedAt ?? row.createdAt).getTime();

function readCursor(value) {
  if (value === undefined || value === "") return null;
  const [, seen, time, id] =
    /^([01])_(\d{1,15})_(\w{1,100})$/.exec(value) ?? [];
  if (!id) throw invalid("cursor");
  return { seen: Number(seen), time: Number(time), id };
}
// Аввал нодида, баъд дидашуда, дар ҳар қисм аз нав ба кӯҳна (008-AC19).
const compare = (a, b) =>
  a.seen - b.seen ||
  b.time - a.time ||
  (a.id < b.id ? 1 : a.id > b.id ? -1 : 0);

const ENDING_MS = 3 * 60 * 60_000;
const followed = (viewerId) => [
  activeStories(viewerId),
  {
    author: {
      followers: { some: { followerId: viewerId, status: "ACCEPTED" } },
      restrictedBy: { none: { ownerId: viewerId, mutedStories: true } },
    },
  },
];

// Stories-и нодидаи обунаҳо, ки то анҷомашон камтар аз 3 соат мондааст (R-198).
export async function readEnding(db, viewerId) {
  const rows = await db.story.findMany({
    where: {
      AND: [
        ...followed(viewerId),
        { expiresAt: { lt: new Date(Date.now() + ENDING_MS) } },
        { views: { none: { accountId: viewerId } } },
      ],
    },
    orderBy: [{ expiresAt: "asc" }, { id: "asc" }],
    take: 100,
    select: {
      ...ringSelect(viewerId),
      expiresAt: true,
      author: {
        select: {
          id: true,
          username: true,
          profile: { select: { displayName: true, avatarMediaId: true } },
        },
      },
    },
  });
  const groups = [...Map.groupBy(rows, (row) => row.authorId).values()];
  return {
    accounts: groups.slice(0, PAGE).map((stories) => ({
      ...toPerson(stories[0].author),
      ring: ringOf(stories, false),
      expiresAt: stories[0].expiresAt,
    })),
  };
}

// Навори Stories. Ҳамаи Stories-и фаъоли обунаҳо якбора хонда мешаванд: онҳо танҳо барои 24 соатанд.
export async function readBar(db, viewerId, cursor) {
  const after = readCursor(cursor);
  const follows = {
    followers: { some: { followerId: viewerId, status: "ACCEPTED" } },
    restrictedBy: { none: { ownerId: viewerId, mutedStories: true } },
  };
  const [mine, rows, lives] = await Promise.all([
    db.story.findMany({
      where: {
        authorId: viewerId,
        state: "PUBLISHED",
        expiresAt: { gt: new Date() },
      },
      select: ringSelect(viewerId),
    }),
    db.story.findMany({
      where: {
        AND: followed(viewerId),
      },
      select: ringSelect(viewerId),
    }),
    // Эфирҳо дар аввали навор, танҳо дар саҳифаи якум (015-AC6).
    after ? [] : activeLives(db, viewerId, { OR: [follows, { id: viewerId }] }),
  ]);
  const all = [...Map.groupBy(rows, (row) => row.authorId)]
    .map(([id, stories]) => ({
      id,
      ring: ringOf(stories, false),
      seen: stories.every((row) => row.views.length) ? 1 : 0,
      time: Math.max(...stories.map(timeOf)),
    }))
    .sort(compare)
    .filter((item) => !after || compare(after, item) < 0);
  const page = all.slice(0, PAGE);
  const people = await db.account.findMany({
    where: { id: { in: page.map((item) => item.id) } },
    select: {
      id: true,
      username: true,
      profile: { select: { displayName: true, avatarMediaId: true } },
    },
  });
  const last = page.at(-1);
  return {
    own: {
      ring: ringOf(mine, true),
      liveId: lives.find((row) => row.owner.id === viewerId)?.id ?? null,
    },
    lives: lives
      .filter((row) => row.owner.id !== viewerId)
      .map((row) => ({ ...toPerson(row.owner), liveId: row.id })),
    accounts: page.flatMap(({ id, ring }) => {
      const person = people.find((row) => row.id === id);
      return person ? [{ ...toPerson(person), ring }] : [];
    }),
    nextCursor:
      all.length > PAGE ? `${last.seen}_${last.time}_${last.id}` : null,
  };
}
