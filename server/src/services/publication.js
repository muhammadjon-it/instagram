import { canViewAccount } from "./access.js";
import { notify, notifyCaption } from "./notify.js";
import { withExtra } from "./postExtras.js";
import { activeStories } from "./storyAccess.js";
import { withTransaction } from "../db/transaction.js";
import { appError, forbidden, invalid } from "../utils/errors.js";

export const DAY_MS = 86_400_000;
const transitions = {
  PROCESSING: new Set(["PUBLISHED", "FAILED"]),
  PUBLISHED: new Set(["ARCHIVED"]),
  FAILED: new Set(["PROCESSING"]),
  ARCHIVED: new Set(["PUBLISHED"]),
};
const kinds = {
  post: ["post-image", "post-video"],
  story: ["story"],
  reel: ["reel"],
};

// Ҳар гузариши ҳолат аз ин ҷо мегузарад. Агар ҳолат аллакай дигар бошад, ҳеҷ чиз иваз намешавад.
export function createPublicationService(db, model) {
  if (!Object.hasOwn(kinds, model))
    throw new Error("INVALID_PUBLICATION_MODEL");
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
// 24 соати Story аз лаҳзаи нашр ҳисоб мешавад (008-AC32).
const published = (model, now = new Date()) =>
  model === "story"
    ? { publishedAt: now, expiresAt: new Date(now.getTime() + DAY_MS) }
    : {};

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

export async function publishReady(tx, mediaId) {
  const count = await createPublicationService(tx, "post").transition(
    {
      ...usesMedia("post", mediaId),
      AND: { media: { every: { state: "PUBLISHED" } } },
    },
    "PROCESSING",
    "PUBLISHED",
    { publishedAt: new Date() },
  );
  if (count)
    await notifyCaption(
      tx,
      await tx.post.findFirstOrThrow({ where: usesMedia("post", mediaId) }),
    );
  for (const model of ["story", "reel"]) {
    const changed = await createPublicationService(tx, model).transition(
      usesMedia(model, mediaId),
      "PROCESSING",
      "PUBLISHED",
      published(model),
    );
    if (changed && model === "story")
      for (const story of await tx.story.findMany({ where: { mediaId } }))
        await notifyStory(tx, story);
  }
}
export async function failPublications(tx, mediaId) {
  for (const model of Object.keys(kinds))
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
  for (const model of Object.keys(kinds))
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
      profile: { select: { displayName: true, avatarMediaId: true } },
    },
  },
};
const include = {
  post: postInclude,
  reel: { media: true },
};
export const toMedia = (m) => ({
  id: m.id,
  state: m.state,
  url: `/api/media/${m.id}`,
  mimeType: m.displayMimeType ?? m.mimeType,
  width: m.width,
  height: m.height,
  durationMs: m.durationMs,
});
export const toPostDto = (row) => ({
  id: row.id,
  authorId: row.authorId,
  author: {
    id: row.author.id,
    username: row.author.username,
    displayName: row.author.profile?.displayName ?? null,
    avatarMediaId: row.author.profile?.avatarMediaId ?? null,
  },
  state: row.state,
  caption: row.caption,
  pinned: Boolean(row.pinnedAt),
  aspect: row.aspect,
  shareCount: row.shareCount,
  createdAt: row.createdAt,
  publishedAt: row.publishedAt,
  media: row.media.map(toMedia),
});
const toDto = (row) => ({
  id: row.id,
  authorId: row.authorId,
  state: row.state,
  createdAt: row.createdAt,
  media: [row.media].flat().map(toMedia),
});

// Reel як файл дорад. Постро services/post.js месозад, Story-ро services/story.js.
export async function createPublication(db, model, authorId, { mediaId }) {
  if (typeof mediaId !== "string" || !mediaId) throw invalid("mediaIds");
  return withTransaction(db, async (tx) => {
    // Қулф намегузорад, ки коркарди файл дар байни санҷиш ва сохтани нашр тамом шавад.
    await tx.$queryRaw`SELECT "id" FROM "Media" WHERE "id" = ${mediaId} FOR UPDATE`;
    const media = await tx.media.findUnique({ where: { id: mediaId } });
    if (media?.ownerId !== authorId) throw forbidden();
    if (!kinds[model].includes(media.kind))
      throw invalid("mediaIds", "WRONG_KIND");
    if (!media.queuedAt) throw appError(409, "UPLOAD_INCOMPLETE");
    if (media.state === "FAILED")
      throw appError(409, "MEDIA_PROCESSING_FAILED");
    const row = await tx[model].create({
      data: {
        authorId,
        state: media.state === "PUBLISHED" ? "PUBLISHED" : "PROCESSING",
        mediaId,
      },
      include: include[model],
    });
    return toDto(row);
  });
}

// Нашри нотайёр, ноком ё бойгониро танҳо соҳибаш мебинад.
export async function readPublication(db, model, id, viewerId) {
  const row = await db[model].findUnique({
    where: { id },
    include: include[model],
  });
  if (!row) throw forbidden();
  if (row.authorId !== viewerId) {
    if (row.state !== "PUBLISHED") throw forbidden();
    if (!(await canViewAccount(db, row.authorId, viewerId))) throw forbidden();
  }
  return model === "post"
    ? withExtra(db, viewerId, toPostDto(row))
    : toDto(row);
}
