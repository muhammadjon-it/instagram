import { withTransaction } from "../db/transaction.js";
import { appError, forbidden, invalid } from "../utils/errors.js";
import { readCaption } from "./caption.js";
import {
  createPublicationService,
  postInclude,
  toPostDto,
} from "./publication.js";

const KINDS = ["post-image", "post-video"];
const MAX_FILES = 20;
// ТЗ R-117: аз 4:5 то 1.91:1.
const MIN_ASPECT = 0.8;
const MAX_ASPECT = 1.91;

const inRange = (value, min, max, fallback) => {
  if (value === undefined) return fallback;
  if (typeof value !== "number" || !(value >= min && value <= max))
    throw invalid("media");
  return value;
};

// { id, x?, y?, zoom? }: x ва y ҷойи буридан дар ҷойи озод (0–1), zoom 1–3.
function readFiles(media) {
  if (!Array.isArray(media) || !media.length) throw invalid("media");
  if (media.length > MAX_FILES) throw invalid("media", "MAX");
  const files = media.map((file) => {
    if (typeof file?.id !== "string" || !file.id) throw invalid("media");
    return {
      id: file.id,
      cropX: inRange(file.x, 0, 1, 0.5),
      cropY: inRange(file.y, 0, 1, 0.5),
      cropZoom: inRange(file.zoom, 1, 3, 1),
    };
  });
  if (new Set(files.map((file) => file.id)).size !== files.length)
    throw invalid("media");
  return files;
}

function readAspect(value) {
  if (value === undefined || value === null) return null;
  if (
    typeof value !== "number" ||
    !(value >= MIN_ASPECT && value <= MAX_ASPECT)
  )
    throw invalid("aspect");
  return value;
}

// Таносуби «аслӣ»: файли аввали рӯйхат, дар ҳудуди иҷозатдодашуда.
const ownAspect = ({ width, height }) =>
  width && height
    ? Math.min(MAX_ASPECT, Math.max(MIN_ASPECT, width / height))
    : 1;

export async function createPost(db, authorId, input) {
  const files = readFiles(input.media);
  const chosen = readAspect(input.aspect);
  const caption = readCaption(input.caption);
  const ids = files.map((file) => file.id);
  return withTransaction(db, async (tx) => {
    // Қулф намегузорад, ки ду пост якбора ҳамон файлро гирад.
    await tx.$queryRaw`SELECT "id" FROM "Media" WHERE "id" = ANY(${ids}) ORDER BY "id" FOR UPDATE`;
    const rows = await tx.media.findMany({ where: { id: { in: ids } } });
    const media = ids.map((id) => rows.find((row) => row.id === id));
    if (media.some((row) => row?.ownerId !== authorId)) throw forbidden();
    if (media.some((row) => !KINDS.includes(row.kind)))
      throw invalid("media", "WRONG_KIND");
    const used = media.find((row) => row.postId || row.queuedAt);
    if (used)
      throw appError(409, "MEDIA_ALREADY_USED", {
        media: { code: "USED", ...(used.postId && { postId: used.postId }) },
      });
    if (media.some((row) => !row.objectKey))
      throw appError(409, "UPLOAD_INCOMPLETE");
    const { id } = await tx.post.create({
      data: {
        authorId,
        caption,
        state: "PROCESSING",
        aspect: chosen ?? ownAspect(media[0]),
      },
    });
    // Файлҳо дар ҳамин транзаксия ба навбати коркард мегузаранд.
    for (const [position, { id: mediaId, ...crop }] of files.entries())
      await tx.media.update({
        where: { id: mediaId },
        data: {
          postId: id,
          position,
          ...crop,
          queuedAt: new Date(),
          state: "PROCESSING",
        },
      });
    return toPostDto(
      await tx.post.findUnique({ where: { id }, include: postInclude }),
    );
  });
}

const find = async (db, id) =>
  toPostDto(await db.post.findUnique({ where: { id }, include: postInclude }));

// Қулф намегузорад, ки коркарди файл ва амали муаллиф ҳамдигарро вайрон кунанд.
async function lockOwn(tx, authorId, id) {
  const [row] =
    await tx.$queryRaw`SELECT "authorId", "state"::text AS "state" FROM "Post" WHERE "id" = ${id} FOR UPDATE`;
  if (row?.authorId !== authorId) throw forbidden();
  return row;
}

// Постҳои нотайёр ва нокоми худи муаллиф, барои навори ҳолат.
export async function pendingPosts(db, authorId) {
  const rows = await db.post.findMany({
    where: { authorId, state: { in: ["PROCESSING", "FAILED"] } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    include: postInclude,
  });
  return { posts: rows.map(toPostDto) };
}

export async function editPost(db, authorId, id, input) {
  const extra = Object.keys(input).find((field) => field !== "caption");
  if (extra) throw invalid(extra);
  if (input.caption === undefined) throw invalid("caption", "REQUIRED");
  const caption = readCaption(input.caption);
  return withTransaction(db, async (tx) => {
    await lockOwn(tx, authorId, id);
    await tx.post.update({ where: { id }, data: { caption } });
    return find(tx, id);
  });
}

// Калидҳои файлҳоро медиҳад: онҳо танҳо баъди commit нест мешаванд.
export async function deletePost(db, authorId, id) {
  return withTransaction(db, async (tx) => {
    await lockOwn(tx, authorId, id);
    const media = await tx.media.findMany({
      where: { postId: id },
      select: { objectKey: true, displayKey: true },
    });
    await tx.post.delete({ where: { id } });
    return media.flatMap((m) => [m.objectKey, m.displayKey]).filter(Boolean);
  });
}

export async function retryPost(db, authorId, id) {
  return withTransaction(db, async (tx) => {
    const { state } = await lockOwn(tx, authorId, id);
    const queued = state === "FAILED";
    if (queued) {
      await tx.media.updateMany({
        where: { postId: id, state: "FAILED" },
        data: { state: "PROCESSING", failureCode: null, queuedAt: new Date() },
      });
      await createPublicationService(tx, "post").transition(
        { id },
        "FAILED",
        "PROCESSING",
      );
    }
    return { post: await find(tx, id), queued };
  });
}
