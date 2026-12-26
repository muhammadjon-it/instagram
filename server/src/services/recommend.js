import { remixOpen } from "./access.js";
import { notBlocked } from "./relations.js";

// Аз ин зиёд пост баҳо дода намешавад: навтаринҳо кифояанд.
const CANDIDATES = 1000;
const ACCOUNTS = 30;
// Лайку шарҳи e баробар зиёдтар постро ҳамин қадар соат «навтар» мекунад.
const HOURS = 36;

// Ҳисобҳое, ки ба бинанда тавсия кардан мумкин аст: на худаш, на обуна ё дархост, на Block, Mute ё Restrict.
const stranger = (viewerId) => ({
  AND: [
    notBlocked(viewerId),
    {
      id: { not: viewerId },
      followers: { none: { followerId: viewerId } },
      notSuggestedBy: { none: { ownerId: viewerId } },
      restrictedBy: {
        none: {
          ownerId: viewerId,
          OR: [{ mutedPosts: true }, { restricted: true }],
        },
      },
    },
  ],
});
// Танҳо ҳисоби Public: мавод ва обуначиёни ҳисоби пӯшида ба бегона дода намешаванд (012-AC4).
export const suggestedPosts = (viewerId) => ({
  ...remixOpen(viewerId),
  inFeed: true,
  preferences: {
    none: { accountId: viewerId, kind: "NOT_INTERESTED" },
  },
  state: "PUBLISHED",
  author: { AND: [stranger(viewerId), { visibility: "PUBLIC" }] },
});

const byScore = (a, b) => b.score - a.score || (a.id < b.id ? 1 : -1);
export const compareRanks = (a, b) =>
  a.round - b.round ||
  b.authorScore - a.authorScore ||
  (a.authorId < b.authorId ? 1 : -1);

// Тартиби тавсияҳо: даври аввал аз ҳар муаллиф беҳтарин посташ, баъд дуюмаш. Дар ҳар давр муаллифон бо як навбат
// меоянд (аз рӯйи беҳтарин посташон), пас як муаллиф ду бор паси ҳам намеояд, то дигарон ҳастанд (012-AC3).
// Холи пост бо вақт иваз намешавад, лайку шарҳи баъди at ҳисоб намешаванд: саҳифаҳо такрор намешаванд.
export async function rankPosts(db, viewerId, at) {
  const until = { createdAt: { lte: at } };
  const rows = await db.post.findMany({
    where: { ...suggestedPosts(viewerId), publishedAt: { lte: at } },
    orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
    take: CANDIDATES,
    select: {
      id: true,
      authorId: true,
      publishedAt: true,
      hiddenFor: { where: { accountId: viewerId }, select: { postId: true } },
      _count: {
        select: {
          likes: { where: until },
          comments: { where: { ...until, state: "VISIBLE" } },
        },
      },
    },
  });
  const authors = new Map();
  return (
    rows
      .map(({ id, authorId, publishedAt, hiddenFor, _count: count }) => ({
        id,
        authorId,
        hidden: hiddenFor.length > 0,
        score: Math.round(
          1e6 *
            (Math.log(1 + count.likes + 2 * count.comments) +
              publishedAt.getTime() / (HOURS * 3_600_000)),
        ),
      }))
      .sort(byScore)
      .map((row) => {
        const author = authors.get(row.authorId) ?? {
          round: 0,
          authorScore: row.score,
        };
        author.round += 1;
        authors.set(row.authorId, author);
        return { ...row, ...author };
      })
      // Пости пинҳоншуда ҷойи худро нигоҳ медорад, вагарна дигар постҳои муаллиф мелағжанд ва гум мешаванд.
      .filter((row) => !row.hidden)
      .sort(compareRanks)
  );
}

// «Тавсияҳо барои шумо»: аввал онҳое, ки обунаҳои ман пайгирӣ мекунанд, баъд машҳурҳо (R-049).
export async function suggestAccounts(db, viewerId) {
  const rows = await db.account.findMany({
    where: stranger(viewerId),
    orderBy: [{ followers: { _count: "desc" } }, { id: "asc" }],
    take: 200,
    select: {
      id: true,
      username: true,
      visibility: true,
      profile: { select: { displayName: true, avatarMediaId: true } },
      followers: {
        where: {
          status: "ACCEPTED",
          follower: {
            ...notBlocked(viewerId),
            followers: { some: { followerId: viewerId, status: "ACCEPTED" } },
          },
        },
        orderBy: { createdAt: "asc" },
        select: { follower: { select: { username: true } } },
      },
    },
  });
  return {
    accounts: rows
      .map(({ followers, profile, visibility, ...row }) => {
        const mutual = visibility === "PUBLIC" ? followers : [];
        return {
          ...row,
          visibility,
          displayName: profile?.displayName ?? null,
          avatarMediaId: profile?.avatarMediaId ?? null,
          followStatus: null,
          followedBy: mutual[0]?.follower.username ?? null,
          mutualCount: mutual.length,
        };
      })
      .sort((a, b) => b.mutualCount - a.mutualCount)
      .slice(0, ACCOUNTS),
  };
}
