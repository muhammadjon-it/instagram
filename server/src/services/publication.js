import { viewablePosts } from "./access.js";
import { notifyCollaborators } from "./collab.js";
import { notify, notifyCaption } from "./notify.js";
import { notifyTags } from "./postDetails.js";
import { withExtra } from "./postExtras.js";
import { toGrid } from "./slideOptions.js";
import { activeStories } from "./storyAccess.js";
import { withTransaction } from "../db/transaction.js";
import { forbidden } from "../utils/errors.js";

export const DAY_MS = 86_400_000;
const transitions = {
  DRAFT: new Set(["PROCESSING"]),
  PROCESSING: new Set(["PUBLISHED", "SCHEDULED", "FAILED"]),
  SCHEDULED: new Set(["PUBLISHED"]),
  PUBLISHED: new Set(["ARCHIVED"]),
  FAILED: new Set(["PROCESSING"]),
  ARCHIVED: new Set(["PUBLISHED"]),
};
// Reel навъи пост аст (ADR-0033).
const MODELS = ["post", "story"];

// Ҳар гузариши ҳолат аз ин ҷо мегузарад. Агар ҳолат аллакай дигар бошад, ҳеҷ чиз иваз намешавад.
export function createPublicationService(db, model) {
  if (!MODELS.includes(model)) throw new Error("INVALID_PUBLICATION_MODEL");
  return {
    async transition(where, from, to, data = {}) {
      if (!transitions[from]?.has(to))
        throw new Error("INVALID_PUBLICATION_TRANSITION");
      return (
        await db[model].updateMany({
          where: { ...where, state: from },
          data: { ...data, state: to },
        })
      ).count;
    },
  };
}

const usesMedia = (model, mediaId) =>
  model === "post" ? { media: { some: { id: mediaId } } } : { mediaId };

// Одамони қайдшуда хабар мегиранд, танҳо агар худи Story-ро дида тавонанд (008-AC54).
export async function notifyStory(tx, { id, authorId }) {
  const mentions = await tx.storyElement.findMany({
    where: { storyId: id, kind: "MENTION" },
    select: { accountId: true },
  });
  const people = [];
  for (const { accountId } of mentions)
    if (
      await tx.story.count({
        where: { AND: [{ id }, activeStories(accountId)] },
      })
    )
      people.push(accountId);
  if (people.length)
    await notify(tx, people, {
      kind: "STORY_MENTION",
      actorId: authorId,
      storyId: id,
    });
}

// Файлҳои як карусел ҳолаташро якҷоя муайян мекунанд, пас тағйирҳои онҳо навбат ба навбат мераванд.
// Онро пеш аз иваз кардани ҳолати Media даъват кунед.
export async function lockPosts(tx, mediaId) {
  await tx.$queryRaw`SELECT p."id" FROM "Post" p JOIN "Media" m ON m."postId" = p."id" WHERE m."id" = ${mediaId} FOR UPDATE OF p`;
}

// Пост барои дигарон пайдо шуд: номбаршуда, қайдшуда ва ҳаммуаллиф хабар мегиранд.
export async function announce(tx, post) {
  await notifyCaption(tx, post);
  await notifyTags(tx, post);
  await notifyCollaborators(tx, post);
}

export async function publishReady(tx, mediaId) {
  const now = new Date();
  const posts = createPublicationService(tx, "post");
  const ready = {
    ...usesMedia("post", mediaId),
    AND: { media: { every: { state: "PUBLISHED" } } },
  };
  // Вақташ ҳанӯз нарасидааст: файлҳо тайёр, нашр дар publishAt (018-AC5).
  await posts.transition(
    { ...ready, publishAt: { gt: now } },
    "PROCESSING",
    "SCHEDULED",
  );
  const count = await posts.transition(ready, "PROCESSING", "PUBLISHED", {
    publishedAt: now,
  });
  if (count)
    await announce(
      tx,
      await tx.post.findFirstOrThrow({ where: usesMedia("post", mediaId) }),
    );
  const stories = await createPublicationService(tx, "story").transition(
    { mediaId },
    "PROCESSING",
    "PUBLISHED",
    // 24 соати Story аз лаҳзаи нашр ҳисоб мешавад (008-AC32).
    { publishedAt: now, expiresAt: new Date(now.getTime() + DAY_MS) },
  );
  if (stories)
    for (const story of await tx.story.findMany({ where: { mediaId } }))
      await notifyStory(tx, story);
}
export async function failPublications(tx, mediaId) {
  for (const model of MODELS)
    await createPublicationService(tx, model).transition(
      usesMedia(model, mediaId),
      "PROCESSING",
      "FAILED",
    );
}
export async function retryPublications(tx, mediaId) {
  // Карусел аз FAILED танҳо вақте мебарояд, ки дигар файли ноком надорад.
  const post = {
    ...usesMedia("post", mediaId),
    AND: { media: { none: { state: "FAILED" } } },
  };
  for (const model of MODELS)
    await createPublicationService(tx, model).transition(
      model === "post" ? post : usesMedia(model, mediaId),
      "FAILED",
      "PROCESSING",
    );
}

export const postInclude = {
  media: { orderBy: { position: "asc" } },
  author: {
    select: {
      id: true,
      username: true,
      verifiedAt: true,
      profile: { select: { displayName: true, avatarMediaId: true } },
    },
  },
};
export const toMedia = (m) => ({
  id: m.id,
  state: m.state,
  url: `/api/media/${m.id}`,
  mimeType: m.displayMimeType ?? m.mimeType,
  width: m.width,
  height: m.height,
  durationMs: m.durationMs,
  alt: m.alt ?? null,
  text: m.slideText ?? null,
  // Cover-и Reel. v: баъди иваз браузер акси навро мегирад.
  ...(m.posterKey && {
    poster: `/api/media/${m.id}/poster?v=${m.posterKey.slice(0, 8)}`,
  }),
});
export const toPostDto = (row) => ({
  id: row.id,
  kind: row.kind,
  authorId: row.authorId,
  author: {
    id: row.author.id,
    username: row.author.username,
    displayName: row.author.profile?.displayName ?? null,
    avatarMediaId: row.author.profile?.avatarMediaId ?? null,
    verified: Boolean(row.author.verifiedAt),
  },
  place: row.place,
  state: row.state,
  caption: row.caption,
  pinned: Boolean(row.pinnedAt),
  aspect: row.aspect,
  grid: toGrid(row),
  shareCount: row.shareCount,
  createdAt: row.createdAt,
  publishedAt: row.publishedAt,
  media: row.media.map(toMedia),
});
// Пост ё Reel барои як бинанда. Нотайёр, ноком ё бойгониро танҳо соҳибаш мебинад.
export async function readPublication(db, id, viewerId) {
  const row = await db.post.findFirst({
    where: { AND: [{ id }, viewablePosts(viewerId)] },
    include: postInclude,
  });
  if (!row) throw forbidden();
  return withExtra(db, viewerId, toPostDto(row));
}
