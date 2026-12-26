import { countedComments, notBlocked } from "./relations.js";
import { readDetails } from "./postDetails.js";
import { readReelExtras } from "./reelExtras.js";
import { readRings } from "./storyAccess.js";

const counter = (rows) => {
  const counts = new Map(rows.map((row) => [row.postId, row._count._all]));
  return (id) => counts.get(id) ?? 0;
};

// Шумораҳо ва ҳолати худи бинанда барои тамоми саҳифаи постҳо, бо чанд дархости гурӯҳӣ (006, D3 ва D4).
// null: шумораро муаллиф пинҳон кардааст ё шарҳҳо хомӯшанд.
export async function withExtras(db, viewerId, posts) {
  if (!posts.length) return [];
  const postId = { in: posts.map((post) => post.id) };
  const count = (model, where) =>
    db[model].groupBy({
      by: ["postId"],
      where: { postId, ...where },
      _count: { _all: true },
    });
  const own = (model, more) =>
    db[model].findMany({
      where: { postId, accountId: viewerId },
      select: { postId: true, ...more },
    });
  const others = { account: notBlocked(viewerId) };
  const [
    details,
    reels,
    follows,
    rings,
    rows,
    likes,
    comments,
    reposts,
    ...mine
  ] = await Promise.all([
    readDetails(
      db,
      viewerId,
      posts.map((post) => post.id),
    ),
    readReelExtras(
      db,
      viewerId,
      posts.filter((post) => post.kind === "REEL").map((post) => post.id),
    ),
    db.follow.findMany({
      where: {
        followerId: viewerId,
        followingId: { in: posts.map((post) => post.authorId) },
      },
      select: { followingId: true, status: true },
    }),
    readRings(
      db,
      viewerId,
      posts.map((post) => post.authorId),
    ),
    db.post.findMany({
      where: { id: postId },
      select: {
        id: true,
        state: true,
        likesHidden: true,
        commentsOff: true,
        author: { select: { visibility: true } },
      },
    }),
    count("like", others),
    count("comment", countedComments(viewerId)),
    count("repost", others),
    own("like"),
    own("save"),
    own("repost", { note: true }),
  ]);
  const settings = new Map(rows.map((row) => [row.id, row]));
  const statuses = new Map(follows.map((row) => [row.followingId, row.status]));
  const [likeCount, commentCount, repostCount] = [likes, comments, reposts].map(
    counter,
  );
  const [liked, saved, reposted] = mine.map(
    (list) => new Set(list.map((row) => row.postId)),
  );
  const notes = new Map(mine[2].map((row) => [row.postId, row.note]));
  return posts.map((post) => {
    const { id, authorId } = post;
    const { state, likesHidden, commentsOff, author } = settings.get(id);
    const extra = reels.get(id);
    return {
      ...post,
      ...details.get(id),
      // Тарҷума танҳо барои матни ҳисоби кушода (017-AC16).
      translatable: Boolean(post.caption) && author.visibility === "PUBLIC",
      author: {
        ...post.author,
        ring: rings(authorId),
        followStatus: statuses.get(authorId) ?? null,
      },
      ...(extra && { reel: extra }),
      likesHidden,
      commentsOff,
      canRepost: state === "PUBLISHED" && author.visibility === "PUBLIC",
      likeCount: likesHidden && authorId !== viewerId ? null : likeCount(id),
      commentCount: commentsOff ? null : commentCount(id),
      repostCount: repostCount(id),
      viewer: {
        liked: liked.has(id),
        saved: saved.has(id),
        reposted: reposted.has(id),
        repostNote: notes.get(id) ?? null,
      },
    };
  });
}

export const withExtra = async (db, viewerId, post) =>
  (await withExtras(db, viewerId, [post]))[0];
