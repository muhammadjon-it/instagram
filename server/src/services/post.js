import { withTransaction } from "../db/transaction.js";
import { appError, forbidden, invalid } from "../utils/errors.js";
import { readCaption } from "./caption.js";
import { saveTags } from "./captionLinks.js";
import { afterCursor, toCursor } from "./cursor.js";
import { notifyCaption } from "./notify.js";
import { viewablePosts } from "./access.js";
import { recheckAudio } from "./audioAccess.js";
import {
  readFileCover,
  readMusic,
  readPeople,
  readPlace,
} from "./postDetails.js";
import { saveCollaborators } from "./collab.js";
import { deletePosts } from "./postFiles.js";
import { readAlt, readNewAudio, readOptions, saveAlts } from "./postOptions.js";
import { publishScheduled, readPublishAt } from "./publishPlan.js";
import { withExtra, withExtras } from "./postExtras.js";
import {
  createPublicationService,
  postInclude,
  toPostDto,
} from "./publication.js";
import { readGrid, saveSlideTexts } from "./slideOptions.js";
import { readTopics, saveTopics } from "./topics.js";

const KINDS = ["post-image", "post-video"];
const MAX_FILES = 20;
const ARCHIVE_PAGE = 24;
// Он чи муаллиф баъди нашр иваз мекунад.
const EDITABLE = [
  "caption",
  "likesHidden",
  "commentsOff",
  "commentAudience",
  "aiLabel",
  "alts",
  "audio",
  "publishAt",
  "collaborators",
  "repostsOff",
  "grid",
  "slideTexts",
];
// ТЗ R-117: аз 4:5 то 1.91:1.
const MIN_ASPECT = 0.8;
const MAX_ASPECT = 1.91;

const inRange = (value, min, max, fallback) => {
  if (value === undefined) return fallback;
  if (typeof value !== "number" || !(value >= min && value <= max))
    throw invalid("media");
  return value;
};

// { id, x?, y?, zoom?, alt? }: x ва y ҷойи буридан дар ҷойи озод (0–1), zoom 1–3.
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
      alt: readAlt(file.alt),
      cover: file.cover,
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
  const topics = readTopics(input.topics);
  const place = readPlace(input.place);
  const options = readOptions(input);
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
    const people = await readPeople(tx, authorId, input.people, media);
    const music = await readMusic(tx, authorId, input.audio);
    const { id } = await tx.post.create({
      data: {
        authorId,
        caption,
        place,
        ...options,
        ...music,
        publishAt: await readPublishAt(tx, authorId, input.publishAt),
        people: { create: people },
        state: "PROCESSING",
        aspect: chosen ?? ownAspect(media[0]),
      },
    });
    await saveTags(tx, id, caption);
    await saveTopics(tx, id, topics);
    if (input.collaborators !== undefined)
      await saveCollaborators(
        tx,
        { id, authorId, state: "PROCESSING" },
        input.collaborators,
      );
    // Файлҳо дар ҳамин транзаксия ба навбати коркард мегузаранд.
    for (const [position, { id: mediaId, cover, ...crop }] of files.entries())
      await tx.media.update({
        where: { id: mediaId },
        data: {
          ...(await readFileCover(tx, authorId, cover, media[position])),
          postId: id,
          position,
          ...crop,
          queuedAt: new Date(),
          state: "PROCESSING",
        },
      });
    return findPost(tx, id);
  });
}

// Танҳо барои муаллиф: амали ӯ аллакай санҷида шудааст.
export const findPost = async (db, id) => {
  const row = await db.post.findUnique({ where: { id }, include: postInclude });
  return withExtra(db, row.authorId, toPostDto(row));
};

// Қулф намегузорад, ки коркарди файл ва амали муаллиф ҳамдигарро вайрон кунанд.
export async function lockOwn(tx, authorId, id) {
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
  return { posts: await withExtras(db, authorId, rows.map(toPostDto)) };
}

// Бознашркунанда хабар намегирад, огоҳиномаи муаллиф низ меравад (R-196).
async function takeReposts(tx, postId) {
  await tx.repost.deleteMany({ where: { postId } });
  await tx.notification.updateMany({
    where: { kind: "REPOST", postId },
    data: { active: false },
  });
}

export async function editPost(db, authorId, id, input) {
  const fields = Object.keys(input);
  const unknown = fields.find((field) => !EDITABLE.includes(field));
  if (unknown) throw invalid(unknown);
  if (!fields.length) throw invalid("caption", "REQUIRED");
  const data = readOptions(input);
  if ("caption" in input) data.caption = readCaption(input.caption);
  if ("grid" in input) Object.assign(data, readGrid(input.grid));
  return withTransaction(db, async (tx) => {
    const { state } = await lockOwn(tx, authorId, id);
    const before = await tx.post.findUnique({ where: { id } });
    if ("publishAt" in input) {
      // Вақти пости аллакай нашршуда иваз намешавад.
      if (!before.publishAt || !["PROCESSING", "SCHEDULED"].includes(state))
        throw appError(409, "CONFLICT");
      data.publishAt = await readPublishAt(tx, authorId, input.publishAt, id);
      if (!data.publishAt) throw invalid("publishAt");
    }
    if ("audio" in input)
      Object.assign(data, await readNewAudio(tx, before, input.audio));
    if ("alts" in input) await saveAlts(tx, id, input.alts);
    if ("slideTexts" in input) await saveSlideTexts(tx, id, input.slideTexts);
    if (data.repostsOff) await takeReposts(tx, id);
    if ("collaborators" in input)
      await saveCollaborators(tx, before, input.collaborators);
    const post = await tx.post.update({ where: { id }, data });
    if ("caption" in data) {
      await saveTags(tx, id, post.caption);
      // Пости нотайёр баъди нашр хабар медиҳад (publication.js).
      if (state === "PUBLISHED") await notifyCaption(tx, post, before.caption);
    }
    return findPost(tx, id);
  });
}

// Нашрҳои ба нақша гирифташуда, аз наздик ба дур. Танҳо барои муаллиф (018-AC6).
export async function scheduledPosts(db, authorId) {
  const rows = await db.post.findMany({
    where: { authorId, state: "SCHEDULED" },
    orderBy: [{ publishAt: "asc" }, { id: "asc" }],
    include: postInclude,
  });
  return { posts: await withExtras(db, authorId, rows.map(toPostDto)) };
}

export async function publishPostNow(db, authorId, id) {
  return withTransaction(db, async (tx) => {
    const { state } = await lockOwn(tx, authorId, id);
    if (!["PROCESSING", "SCHEDULED"].includes(state))
      throw appError(409, "CONFLICT");
    await tx.post.update({ where: { id }, data: { publishAt: null } });
    if (state === "SCHEDULED") await publishScheduled(tx, { id });
    return findPost(tx, id);
  });
}

// Калидҳои файлҳоро медиҳад: онҳо танҳо баъди commit нест мешаванд.
export async function deletePost(db, authorId, id) {
  return withTransaction(db, async (tx) => {
    await lockOwn(tx, authorId, id);
    return deletePosts(tx, { id });
  });
}

// Бойгонӣ ва баргардонидан: вақти нашр, лайкҳо ва шарҳҳо дар ҷояшон мемонанд (R-048).
export async function archivePost(db, authorId, id, archived) {
  const [from, to, data] = archived
    ? ["PUBLISHED", "ARCHIVED", { pinnedAt: null }]
    : ["ARCHIVED", "PUBLISHED", { restoredAt: new Date() }];
  return withTransaction(db, async (tx) => {
    const { state } = await lockOwn(tx, authorId, id);
    if (state !== to) {
      if (state !== from) throw appError(409, "CONFLICT");
      await createPublicationService(tx, "post").transition(
        { id },
        from,
        to,
        data,
      );
    }
    return findPost(tx, id);
  });
}

export async function archivedPosts(db, authorId, cursor) {
  const rows = await db.post.findMany({
    where: {
      AND: [
        { authorId, state: "ARCHIVED" },
        viewablePosts(authorId),
        afterCursor(cursor, "id", "publishedAt"),
      ],
    },
    orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
    take: ARCHIVE_PAGE + 1,
    include: postInclude,
  });
  const page = rows.slice(0, ARCHIVE_PAGE);
  return {
    posts: await withExtras(db, authorId, page.map(toPostDto)),
    nextCursor:
      rows.length > ARCHIVE_PAGE
        ? toCursor(page.at(-1), page.at(-1).id, "publishedAt")
        : null,
  };
}

export async function retryPost(db, authorId, id) {
  return withTransaction(db, async (tx) => {
    const { state } = await lockOwn(tx, authorId, id);
    const queued = state === "FAILED";
    if (queued) {
      await recheckAudio(tx, await tx.post.findUnique({ where: { id } }));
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
    return { post: await findPost(tx, id), queued };
  });
}
