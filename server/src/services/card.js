import { forbidden, invalid } from "../utils/errors.js";
import { viewablePosts } from "./access.js";
import { postInclude, toMedia, toPostDto } from "./publication.js";
import { viewableLives } from "./liveAccess.js";
import { notBlocked } from "./relations.js";
import { activeStories } from "./storyAccess.js";

export const CARD_KINDS = ["POST", "REEL", "STORY", "PROFILE", "LIVE"];

const toPerson = (row) => ({
  id: row.id,
  username: row.username,
  displayName: row.profile?.displayName ?? null,
  avatarMediaId: row.profile?.avatarMediaId ?? null,
});

const publications = (kind) => async (db, viewerId, ids) => {
  const rows = await db.post.findMany({
    where: {
      AND: [
        { id: { in: ids }, kind, state: "PUBLISHED" },
        viewablePosts(viewerId),
      ],
    },
    include: postInclude,
  });
  return rows.map(toPostDto).map((post) => ({
    id: post.id,
    author: post.author,
    caption: post.caption,
    aspect: post.aspect,
    media: post.media[0] ?? null,
    mediaCount: post.media.length,
  }));
};

// Дар паём танҳо навъ ва ID ҳаст. Мазмун ҳар дафъа бо ҳуқуқи ҷории бинанда хонда мешавад (R-044, 009-AC26).
const readers = {
  POST: publications("POST"),
  REEL: publications("REEL"),
  // Баъди 24 соат корти Story барои ҳама баста мешавад, ҳатто агар он дар Highlight бошад (009-AC28).
  async STORY(db, viewerId, ids) {
    const rows = await db.story.findMany({
      where: {
        AND: [
          {
            id: { in: ids },
            state: "PUBLISHED",
            expiresAt: { gt: new Date() },
          },
          { OR: [{ authorId: viewerId }, activeStories(viewerId)] },
        ],
      },
      include: { media: true, author: postInclude.author },
    });
    return rows.map((row) => ({
      id: row.id,
      author: toPerson(row.author),
      media: row.media && toMedia(row.media),
    }));
  },
  // Баъди анҷом корт мемонад, вале «Эфир тамом шуд» менависад (015-AC18).
  async LIVE(db, viewerId, ids) {
    const rows = await db.live.findMany({
      where: { AND: [{ id: { in: ids } }, viewableLives(viewerId)] },
      include: { owner: postInclude.author },
    });
    return rows.map((row) => ({
      id: row.id,
      author: toPerson(row.owner),
      title: row.title,
      ended: row.status === "ENDED",
    }));
  },
  async PROFILE(db, viewerId, ids) {
    const rows = await db.account.findMany({
      where: { id: { in: ids }, ...notBlocked(viewerId) },
      select: {
        ...postInclude.author.select,
        posts: {
          where: { AND: [{ state: "PUBLISHED" }, viewablePosts(viewerId)] },
          orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
          take: 3,
          select: { media: { orderBy: { position: "asc" }, take: 1 } },
        },
      },
    });
    return rows.map((row) => ({
      ...toPerson(row),
      posts: row.posts.flatMap((post) => post.media.map(toMedia)),
    }));
  },
};

// Корти ҳамаи паёмҳои саҳифа. Дастнорас: танҳо навъ, бе ID ва бе ном.
export async function readCards(db, viewerId, messages) {
  const found = new Map();
  for (const kind of CARD_KINDS) {
    const ids = messages
      .filter((row) => row.cardKind === kind && row.cardId)
      .map((row) => row.cardId);
    if (!ids.length) continue;
    for (const item of await readers[kind](db, viewerId, [...new Set(ids)]))
      found.set(`${kind}:${item.id}`, item);
  }
  return ({ cardKind, cardId }) => {
    if (!cardKind) return null;
    const item = found.get(`${cardKind}:${cardId}`);
    return item
      ? { kind: cardKind, available: true, ...item }
      : { kind: cardKind, available: false };
  };
}

// Фиристанда танҳо он чиро мубодила мекунад, ки худаш мебинад.
export async function requireCard(db, senderId, card) {
  if (!CARD_KINDS.includes(card?.kind) || typeof card.id !== "string")
    throw invalid("card");
  if (!(await readers[card.kind](db, senderId, [card.id])).length)
    throw forbidden();
  // Эфири Close Friends-ро танҳо пахшкунанда мефиристад (015-AC18).
  if (
    card.kind === "LIVE" &&
    !(await db.live.count({
      where: {
        id: card.id,
        status: "LIVE",
        OR: [{ audience: "ALL" }, { ownerId: senderId }],
      },
    }))
  )
    throw forbidden();
  return { cardKind: card.kind, cardId: card.id };
}
