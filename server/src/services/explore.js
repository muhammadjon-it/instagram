import { invalid } from "../utils/errors.js";
import { readRanked } from "./rankedLists.js";
import {
  loadPosts,
  rankExplore,
  rankTrending,
  readCandidates,
  suggested,
} from "./recommend.js";
import { hasTopic, TOPICS } from "./topics.js";
import { trendScores } from "./trending.js";

const PAGE = 18;
const MAX_LIST = 500;
// Дар ҳар нӯҳ мавод яктои машҳуртарин ҷойи калон мегирад (012-AC18).
const GROUP = 9;
const SMALLEST_GROUP = 3;

// Филтр → кадом мавод ва бо кадом тартиб (R-067).
const FILTERS = {
  "for-you": { where: {}, rank: rankExplore },
  reels: { where: { kind: "REEL" }, rank: rankExplore },
  trending: {
    where: {},
    rank: (db, _, rows, now) => rankTrending(db, rows, now),
  },
};
for (const topic of TOPICS)
  FILTERS[topic] = { where: hasTopic(topic), rank: FILTERS.trending.rank };

async function markLarge(db, posts, now) {
  const trend = await trendScores(
    db,
    posts.map(({ id }) => id),
    now,
  );
  return posts.map((post, index) => {
    const start = index - (index % GROUP);
    const group = posts.slice(start, start + GROUP);
    const [top] = group.toSorted((a, b) => trend.get(b.id) - trend.get(a.id));
    return {
      ...post,
      large: group.length >= SMALLEST_GROUP && top.id === post.id,
    };
  });
}

// Шабакаи Explore (R-063). Ҳар саҳифа танҳо маводи ҳоло Public ва иҷозатдодашударо медиҳад (R-071).
export async function readExplore(
  db,
  viewerId,
  { filter = "for-you", cursor },
  { lists, now },
) {
  if (!Object.hasOwn(FILTERS, filter)) throw invalid("filter");
  const { where, rank } = FILTERS[filter];
  const { items, nextCursor } = await readRanked(lists, {
    viewerId,
    name: `explore:${filter}`,
    cursor,
    size: PAGE,
    build: async () => {
      const rows = await readCandidates(db, viewerId, where);
      return (await rank(db, viewerId, rows, now()))
        .slice(0, MAX_LIST)
        .map(({ id }) => id);
    },
    load: (ids) =>
      loadPosts(db, viewerId, { AND: [suggested(viewerId), where] }, ids),
  });
  return { posts: await markLarge(db, items, now()), nextCursor };
}
