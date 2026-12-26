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
    backs,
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
    db.follow.findMany({
      where: {
        followerId: { in: posts.map((post) => post.authorId) },
        followingId: viewerId,
        status: "ACCEPTED",
      },
      select: { followerId: true },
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
        commentAudience: true,
        aiLabel: true,
        soundOff: true,
        repostsOff: true,
        publishAt: true,
        audioQueuedAt: true,
        audioFailed: true,
        collaborators: {
          where: { account: notBlocked(viewerId) },
          orderBy: [{ createdAt: "asc" }, { accountId: "asc" }],
          select: {
            status: true,
            account: {
              select: {
                id: true,
                username: true,
                profile: { select: { displayName: true, avatarMediaId: true } },
              },
            },
          },
        },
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
  const followsMe = new Set(backs.map((row) => row.followerId));
  const [likeCount, commentCount, repostCount] = [likes, comments, reposts].map(
    counter,
  );
  const [liked, saved, reposted] = mine.map(
    (list) => new Set(list.map((row) => row.postId)),
  );
  const notes = new Map(mine[2].map((row) => [row.postId, row.note]));
  return posts.map((post) => {
    const { id, authorId } = post;
    const row = settings.get(id);
    const { state, likesHidden, commentsOff, author } = row;
    const isAuthor = authorId === viewerId;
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
      commentAudience: row.commentAudience,
      // Сервер ҳангоми навиштани шарҳ ҳамин қоидаро мепурсад (018-AC22).
      canComment:
        !commentsOff &&
        (isAuthor ||
          row.commentAudience === "EVERYONE" ||
          (row.commentAudience === "FOLLOWERS"
            ? statuses.get(authorId) === "ACCEPTED"
            : followsMe.has(authorId))),
      aiLabel: row.aiLabel,
      soundOff: row.soundOff,
      // Даъвати беҷавобро танҳо муаллиф ва худи даъватшуда мебинанд (018-AC1).
      collaborators: row.collaborators
        .filter(
          ({ status, account }) =>
            status === "ACCEPTED" || isAuthor || account.id === viewerId,
        )
        .map(({ status, account }) => ({
          id: account.id,
          username: account.username,
          displayName: account.profile?.displayName ?? null,
          avatarMediaId: account.profile?.avatarMediaId ?? null,
          status,
        })),
      ...(isAuthor && {
        repostsOff: row.repostsOff,
        publishAt: row.publishAt,
        audioChange: row.audioQueuedAt
          ? "PENDING"
          : row.audioFailed
            ? "FAILED"
            : null,
      }),
      canRepost:
        state === "PUBLISHED" &&
        author.visibility === "PUBLIC" &&
        !row.repostsOff,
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
