import { countedComments, notBlocked } from "./relations.js";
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
  const own = (model) =>
    db[model].findMany({
      where: { postId, accountId: viewerId },
      select: { postId: true },
    });
  const others = { account: notBlocked(viewerId) };
  const [reels, rings, rows, likes, comments, reposts, ...mine] =
    await Promise.all([
      readReelExtras(
        db,
        viewerId,
        posts.filter((post) => post.kind === "REEL").map((post) => post.id),
      ),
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
      own("repost"),
    ]);
  const settings = new Map(rows.map((row) => [row.id, row]));
  const [likeCount, commentCount, repostCount] = [likes, comments, reposts].map(
    counter,
  );
  const [liked, saved, reposted] = mine.map(
    (list) => new Set(list.map((row) => row.postId)),
  );
  return posts.map((post) => {
    const { id, authorId } = post;
    const { state, likesHidden, commentsOff, author } = settings.get(id);
    const extra = reels.get(id);
    return {
      ...post,
      author: {
        ...post.author,
        ring: rings(authorId),
        ...(extra && { followStatus: extra.followStatus }),
      },
      ...(extra && { reel: extra.reel }),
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
      },
    };
  });
}

export const withExtra = async (db, viewerId, post) =>
  (await withExtras(db, viewerId, [post]))[0];
