import { viewablePosts } from "./access.js";
import { readTaste, topicsOf, scoreOf } from "./interest.js";
import { withExtras } from "./postExtras.js";
import { postInclude, toPostDto } from "./publication.js";
import { trendScores } from "./trending.js";

// Барои баҳодиҳӣ навтаринҳо кифоянд.
const MAX_CANDIDATES = 2000;

export const newest = [{ publishedAt: "desc" }, { id: "desc" }];

// Маводи дигарон, ки ин корбар мебинад: бе Hide ва бе муаллифи Mute.
export const others = (viewerId) => ({
  AND: [
    { state: "PUBLISHED", publishedAt: { not: null } },
    { authorId: { not: viewerId } },
    { hiddenFor: { none: { accountId: viewerId } } },
    {
      author: {
        restrictedBy: { none: { ownerId: viewerId, mutedPosts: true } },
      },
    },
    viewablePosts(viewerId),
  ],
});

// Ягона қоидаи «чиро тавсия кардан мумкин аст» барои Home, Explore ва Reels (R-069, R-071):
// танҳо Public, бе Don't suggest ва бе худи маводи Not Interested.
export const suggested = (viewerId) => ({
  AND: [
    others(viewerId),
    {
      author: {
        visibility: "PUBLIC",
        notSuggestedBy: { none: { ownerId: viewerId } },
      },
    },
    { preferences: { none: { accountId: viewerId, kind: "NOT_INTERESTED" } } },
  ],
});

// Номзадҳо аз нав ба кӯҳна. seen: корбар онро дидааст.
export async function readCandidates(db, viewerId, where) {
  const rows = await db.post.findMany({
    where: { AND: [suggested(viewerId), where] },
    orderBy: newest,
    take: MAX_CANDIDATES,
    select: {
      id: true,
      views: {
        where: { accountId: viewerId, historyHidden: false },
        select: { id: true },
        take: 1,
      },
    },
  });
  return rows.map(({ id, views }) => ({ id, seen: views.length > 0 }));
}

const idsOf = (rows) => rows.map(({ id }) => id);
// Аввал нодида. toSorted устувор аст: дар баробарӣ тартиби пешина мемонад.
const unseenFirst = (rows) => rows.toSorted((a, b) => a.seen - b.seen);

// Машҳурӣ, баъд навтар (R-070).
async function byTrend(db, rows, now) {
  const trend = await trendScores(db, idsOf(rows), now);
  return rows.toSorted((a, b) => trend.get(b.id) - trend.get(a.id));
}

// Навбат ба навбат аз ҳар мавзӯъ якто, то корбари нав мавзӯъҳои гуногунро бинад (R-072).
function mixTopics(rows, topics) {
  const groups = new Map();
  for (const row of rows) {
    const topic = topics.get(row.id)?.[0] ?? "";
    groups.set(topic, [...(groups.get(topic) ?? []), row]);
  }
  const mixed = [];
  for (let turn = 0; mixed.length < rows.length; turn++)
    for (const group of groups.values())
      if (group[turn]) mixed.push(group[turn]);
  return mixed;
}

// Тартиби шахсӣ: нодида → холи мавзӯъ → prefer → тартиби додашуда (R-068).
export async function rankPersonal(db, viewerId, rows, prefer = () => 0) {
  const [taste, topics] = await Promise.all([
    readTaste(db, viewerId),
    topicsOf(db, idsOf(rows)),
  ]);
  const score = (row) => scoreOf(taste, topics.get(row.id));
  return unseenFirst(
    rows.toSorted((a, b) => score(b) - score(a) || prefer(b) - prefer(a)),
  );
}

export async function rankExplore(db, viewerId, rows, now) {
  const popular = await byTrend(db, rows, now);
  if ((await readTaste(db, viewerId)).size)
    return rankPersonal(db, viewerId, popular);
  const topics = await topicsOf(db, idsOf(rows));
  return [false, true].flatMap((seen) =>
    mixTopics(
      popular.filter((row) => row.seen === seen),
      topics,
    ),
  );
}
export const rankTrending = byTrend;

// Маводи ин саҳифа, ки ҳоло дастрас аст, бо тартиби ids.
export async function loadPosts(db, viewerId, where, ids) {
  const rows = await db.post.findMany({
    where: { AND: [{ id: { in: ids } }, where] },
    include: postInclude,
  });
  const posts = await withExtras(db, viewerId, rows.map(toPostDto));
  return ids.map((id) => posts.find((post) => post.id === id)).filter(Boolean);
}
