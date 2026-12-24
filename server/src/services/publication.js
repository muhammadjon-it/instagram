import { canViewAccount } from "./access.js";
import { withTransaction } from "../db/transaction.js";
import { appError, forbidden, invalid } from "../utils/errors.js";

const DAY_MS = 86_400_000;
const transitions = {
  PROCESSING: new Set(["PUBLISHED", "FAILED"]),
  PUBLISHED: new Set(["ARCHIVED"]),
  FAILED: new Set(["PROCESSING"]),
  ARCHIVED: new Set(),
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
const published = (model) =>
  model === "story" ? { expiresAt: new Date(Date.now() + DAY_MS) } : {};

// Файлҳои як карусел ҳолаташро якҷоя муайян мекунанд, пас тағйирҳои онҳо навбат ба навбат мераванд.
// Онро пеш аз иваз кардани ҳолати Media даъват кунед.
export async function lockPosts(tx, mediaId) {
  await tx.$queryRaw`SELECT p."id" FROM "Post" p JOIN "_MediaToPost" l ON l."B" = p."id" WHERE l."A" = ${mediaId} ORDER BY p."id" FOR UPDATE OF p`;
}

export async function publishReady(tx, mediaId) {
  await createPublicationService(tx, "post").transition(
    {
      ...usesMedia("post", mediaId),
      AND: { media: { every: { state: "PUBLISHED" } } },
    },
    "PROCESSING",
    "PUBLISHED",
  );
  for (const model of ["story", "reel"])
    await createPublicationService(tx, model).transition(
      usesMedia(model, mediaId),
      "PROCESSING",
      "PUBLISHED",
      published(model),
    );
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

const include = {
  post: {
    media: { orderBy: { createdAt: "asc" } },
    _count: { select: { likes: true } },
  },
  story: { media: true },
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
const toDto = (model, row) => ({
  id: row.id,
  authorId: row.authorId,
  state: row.state,
  createdAt: row.createdAt,
  media: [row.media].flat().map(toMedia),
  ...(model === "post"
    ? { caption: row.caption, likeCount: row._count.likes }
    : {}),
  ...(model === "story" ? { expiresAt: row.expiresAt } : {}),
});

export async function createPublication(
  db,
  model,
  authorId,
  { mediaIds, caption },
) {
  const max = model === "post" ? 20 : 1;
  if (
    !Array.isArray(mediaIds) ||
    !mediaIds.length ||
    mediaIds.length > max ||
    new Set(mediaIds).size !== mediaIds.length ||
    mediaIds.some((id) => typeof id !== "string")
  )
    throw invalid("mediaIds");
  if (
    caption !== undefined &&
    caption !== null &&
    (typeof caption !== "string" || caption.length > 2200)
  )
    throw invalid("caption");
  return withTransaction(db, async (tx) => {
    // Қулф намегузорад, ки коркарди файл дар байни санҷиш ва сохтани нашр тамом шавад.
    await tx.$queryRaw`SELECT "id" FROM "Media" WHERE "id" = ANY(${mediaIds}) ORDER BY "id" FOR UPDATE`;
    const media = await tx.media.findMany({ where: { id: { in: mediaIds } } });
    if (
      media.length !== mediaIds.length ||
      media.some((m) => m.ownerId !== authorId)
    )
      throw forbidden();
    if (media.some((m) => !kinds[model].includes(m.kind)))
      throw invalid("mediaIds", "WRONG_KIND");
    if (media.some((m) => !m.queuedAt))
      throw appError(409, "UPLOAD_INCOMPLETE");
    if (media.some((m) => m.state === "FAILED"))
      throw appError(409, "MEDIA_PROCESSING_FAILED");
    const state = media.every((m) => m.state === "PUBLISHED")
      ? "PUBLISHED"
      : "PROCESSING";
    const link =
      model === "post"
        ? {
            caption: caption ?? null,
            media: { connect: mediaIds.map((id) => ({ id })) },
          }
        : { mediaId: mediaIds[0] };
    const row = await tx[model].create({
      data: {
        authorId,
        state,
        ...link,
        ...(model === "story"
          ? { expiresAt: new Date(Date.now() + DAY_MS) }
          : {}),
      },
      include: include[model],
    });
    return toDto(model, row);
  });
}

// Нашри нотайёр, ноком, бойгонӣ ё муҳлатгузаштаро танҳо соҳибаш мебинад.
export async function readPublication(db, model, id, viewerId) {
  const row = await db[model].findUnique({
    where: { id },
    include: include[model],
  });
  if (!row) throw forbidden();
  if (row.authorId !== viewerId) {
    if (
      row.state !== "PUBLISHED" ||
      (row.expiresAt && row.expiresAt <= new Date())
    )
      throw forbidden();
    if (!(await canViewAccount(db, row.authorId, viewerId))) throw forbidden();
  }
  return toDto(model, row);
}
