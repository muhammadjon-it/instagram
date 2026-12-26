import { withTransaction } from "../db/transaction.js";
import { appError, forbidden, invalid } from "../utils/errors.js";
import { viewablePosts } from "./access.js";
import { recheckAudio, requireAudio } from "./audioAccess.js";
import { readCaption } from "./caption.js";
import { saveTags } from "./captionLinks.js";
import { saveCollaborators } from "./collab.js";
import { notifyCaption } from "./notify.js";
import { lockOwn } from "./post.js";
import { withExtra, withExtras } from "./postExtras.js";
import { readOptions } from "./postOptions.js";
import { readPublishAt } from "./publishPlan.js";
import {
  createPublicationService,
  postInclude,
  toPostDto,
} from "./publication.js";
import {
  clipsInclude,
  clipsLength,
  readClips,
  saveClips,
  toClip,
} from "./reelClips.js";
import { canDownload } from "./reelExtras.js";
import { readSubtitles } from "./subtitles.js";
import { readTopics, saveTopics } from "./topics.js";
import { readTrial } from "./trial.js";

const MIN_LENGTH_MS = 1000;
const MAX_DRAFTS = 100;
const FLAGS = ["allowDownload", "allowRemix", "allowTemplate", "inFeed"];
// То нашр муаллиф ҳама чизро иваз карда метавонад.
const OPEN = ["DRAFT", "FAILED"];

const isObject = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const readNumber = (value, field, min, max, fallback) => {
  if (value === undefined || value === null) return fallback;
  if (!Number.isInteger(value) || value < min || value > max)
    throw invalid(field);
  return value;
};

// Танҳо майдонҳои фиристодашуда: барои сохтан ва таҳрир якхела.
function readFields(input) {
  const data = readOptions(input);
  if (input.caption !== undefined) data.caption = readCaption(input.caption);
  for (const flag of FLAGS)
    if (input[flag] !== undefined) {
      if (typeof input[flag] !== "boolean") throw invalid(flag);
      data[flag] = input[flag];
    }
  return data;
}

function readTrim(trim, durationMs) {
  if (!isObject(trim)) throw invalid("trim");
  const trimStartMs = readNumber(trim.startMs, "trim", 0, durationMs, 0);
  const trimEndMs = readNumber(trim.endMs, "trim", 0, durationMs, durationMs);
  // Видеои худаш аз 1 сония кӯтоҳ бе буридан қабул мешавад.
  if (trimEndMs - trimStartMs < Math.min(MIN_LENGTH_MS, durationMs))
    throw invalid("trim", "TOO_SHORT");
  return { trimStartMs, trimEndMs };
}

async function readCover(tx, authorId, cover, lengthMs, postId) {
  if (!isObject(cover)) throw invalid("cover");
  if (cover.mediaId === undefined || cover.mediaId === null)
    return {
      coverMediaId: null,
      coverAtMs: readNumber(cover.atMs, "cover", 0, lengthMs, 0),
    };
  const media =
    typeof cover.mediaId === "string"
      ? await tx.media.findUnique({
          where: { id: cover.mediaId },
          include: { coverOfReels: { select: { postId: true } } },
        })
      : null;
  if (media?.ownerId !== authorId) throw forbidden();
  if (media.kind !== "reel-cover") throw invalid("cover", "WRONG_KIND");
  if (!media.objectKey) throw appError(409, "UPLOAD_INCOMPLETE");
  // Файл бо Reel-и худ ҳазф мешавад, пас ду Reel онро тақсим намекунанд.
  if (media.coverOfReels.some((row) => row.postId !== postId))
    throw appError(409, "MEDIA_ALREADY_USED");
  return { coverMediaId: media.id };
}

// audio: { id?, startMs?, videoVolume?, audioVolume? }. id null: садои худи видео.
async function readAudio(tx, authorId, audio) {
  if (audio === null) return { audioId: null, edit: { withAudio: false } };
  if (!isObject(audio)) throw invalid("audio");
  const edit = {
    videoVolume: readNumber(audio.videoVolume, "audio", 0, 100, 100),
    audioVolume: readNumber(audio.audioVolume, "audio", 0, 100, 100),
  };
  if (audio.id === undefined || audio.id === null)
    return { audioId: null, edit: { ...edit, withAudio: false } };
  const row = await requireAudio(tx, authorId, audio.id);
  return {
    audioId: row.id,
    edit: {
      ...edit,
      withAudio: true,
      audioStartMs: readNumber(
        audio.startMs,
        "audio",
        0,
        Math.max(0, (row.media?.durationMs ?? row.durationMs) - 1),
        0,
      ),
    },
  };
}

// Асли Remix: Reel-и Public бо иҷозати муаллиф. Remix-и Remix мумкин нест (R-085).
async function requireOriginal(tx, authorId, id) {
  const row =
    typeof id === "string" &&
    (await tx.post.findFirst({
      where: {
        AND: [
          { id, kind: "REEL", state: "PUBLISHED" },
          { allowRemix: true, remixOfId: null },
          { author: { visibility: "PUBLIC" } },
          viewablePosts(authorId),
        ],
      },
      select: { id: true },
    }));
  if (!row) throw appError(409, "REMIX_UNAVAILABLE");
}

const lengthOf = (edit, durationMs) =>
  (edit.trimEndMs ?? durationMs) - (edit.trimStartMs ?? 0);

// Дастури коркард аз input. current: он чи аллакай нигоҳ дошта шудааст.
async function readEdit(tx, authorId, input, durationMs, current = {}) {
  let audioId;
  const edit = {};
  if (input.trim !== undefined)
    Object.assign(edit, readTrim(input.trim, durationMs));
  const length = lengthOf({ ...current, ...edit }, durationMs);
  if (input.cover !== undefined)
    Object.assign(
      edit,
      await readCover(tx, authorId, input.cover, length, current.postId),
    );
  // Буридани нав кадри пешинаро берун намегузорад.
  else if ((current.coverAtMs ?? 0) > length) edit.coverAtMs = 0;
  if (input.audio !== undefined) {
    const audio = await readAudio(tx, authorId, input.audio);
    audioId = audio.audioId;
    Object.assign(edit, audio.edit);
  }
  if (input.subtitles !== undefined)
    edit.subtitles = readSubtitles(input.subtitles);
  return { edit, audioId };
}

const toEdit = (row) => ({
  trim: {
    startMs: row.edit?.trimStartMs ?? 0,
    endMs: row.edit?.trimEndMs ?? row.media[0]?.durationMs ?? 0,
  },
  cover: {
    atMs: row.edit?.coverAtMs ?? 0,
    mediaId: row.edit?.coverMediaId ?? null,
  },
  audio: {
    id: row.audioId,
    startMs: row.edit?.audioStartMs ?? 0,
    videoVolume: row.edit?.videoVolume ?? 100,
    audioVolume: row.edit?.audioVolume ?? 100,
  },
  remixOfId: row.remixOfId,
  clips: row.clips.map(toClip),
  subtitles: row.edit?.subtitles ?? [],
  trial: row.trial,
});
const include = { ...postInclude, edit: true, clips: clipsInclude };
// Видеои асосии Reel-и чандклипа то нашр нест: дар рӯйхати Draft клипи аввал намоён аст.
const withFirstClip = (row) =>
  OPEN.includes(row.state) && row.clips.length && !row.media[0].objectKey
    ? { ...row, media: [row.clips[0].media] }
    : row;

// Ҳар Reel-и худи муаллиф, аз ҷумла Draft.
const findOwn = async (db, id) => {
  const row = await db.post.findUniqueOrThrow({ where: { id }, include });
  return {
    ...(await withExtra(db, row.authorId, toPostDto(withFirstClip(row)))),
    ...(OPEN.includes(row.state) && { edit: toEdit(row) }),
  };
};
const lockReel = async (tx, authorId, id) => {
  await lockOwn(tx, authorId, id);
  const row = await tx.post.findUnique({ where: { id }, include });
  if (row.kind !== "REEL") throw forbidden();
  return row;
};
// Файли Reel: видеои боршуда ё ҷои холӣ барои видеое, ки сервер аз клипҳо месозад (R-165).
async function takeFile(tx, authorId, { mediaId, clips }) {
  if (clips !== undefined) {
    const rows = await readClips(tx, authorId, clips);
    const media = await tx.media.create({
      data: {
        ownerId: authorId,
        kind: "reel",
        mimeType: "video/mp4",
        byteSize: 0,
        durationMs: clipsLength(rows),
      },
    });
    return { media, clips: rows };
  }
  if (typeof mediaId !== "string" || !mediaId)
    throw invalid("mediaId", "REQUIRED");
  // Қулф намегузорад, ки ду Reel якбора ҳамон файлро гирад.
  await tx.$queryRaw`SELECT "id" FROM "Media" WHERE "id" = ${mediaId} FOR UPDATE`;
  const media = await tx.media.findUnique({
    where: { id: mediaId },
    include: { reelClip: { select: { postId: true } } },
  });
  if (media?.ownerId !== authorId) throw forbidden();
  if (media.kind !== "reel") throw invalid("mediaId", "WRONG_KIND");
  const postId = media.postId ?? media.reelClip?.postId;
  if (postId || media.queuedAt)
    throw appError(409, "MEDIA_ALREADY_USED", {
      mediaId: { code: "USED", ...(postId && { postId }) },
    });
  if (!media.objectKey) throw appError(409, "UPLOAD_INCOMPLETE");
  return { media };
}

export async function createReel(db, authorId, input) {
  const data = readFields(input);
  const topics = readTopics(input.topics);
  const { remixOfId = null, draft = false } = input;
  if (typeof draft !== "boolean") throw invalid("draft");
  return withTransaction(db, async (tx) => {
    const { media, clips } = await takeFile(tx, authorId, input);
    if (remixOfId !== null) await requireOriginal(tx, authorId, remixOfId);
    const { edit, audioId } = await readEdit(
      tx,
      authorId,
      input,
      media.durationMs,
    );
    const { id } = await tx.post.create({
      data: {
        ...data,
        authorId,
        kind: "REEL",
        state: draft ? "DRAFT" : "PROCESSING",
        remixOfId,
        audioId,
        trial: await readTrial(tx, authorId, input.trial ?? false),
        publishAt: await readPublishAt(tx, authorId, input.publishAt),
        edit: { create: edit },
      },
    });
    if (input.collaborators !== undefined)
      await saveCollaborators(
        tx,
        { id, authorId, state: "PROCESSING" },
        input.collaborators,
      );
    if (clips) await saveClips(tx, id, clips);
    await saveTags(tx, id, data.caption);
    await saveTopics(tx, id, topics);
    await tx.media.update({
      where: { id: media.id },
      data: {
        postId: id,
        position: 0,
        state: "PROCESSING",
        queuedAt: draft ? null : new Date(),
      },
    });
    return findOwn(tx, id);
  });
}

// Draft ва нокомро пурра таҳрир кардан мумкин аст, нашршударо бе видео, садо ва буридан (R-086).
// Cover-и Reel-и нашршударо changeCover иваз мекунад.
export async function editReel(db, authorId, id, input) {
  const data = readFields(input);
  const topics = input.topics === undefined ? null : readTopics(input.topics);
  return withTransaction(db, async (tx) => {
    const before = await lockReel(tx, authorId, id);
    const open = OPEN.includes(before.state);
    const deep = ["trim", "cover", "audio", "clips"].some(
      (key) => key in input,
    );
    if (deep && !open) throw appError(409, "CONFLICT");
    let { durationMs } = before.media[0];
    if (input.clips !== undefined) {
      if (!before.clips.length) throw appError(409, "CONFLICT");
      const clips = await readClips(tx, authorId, input.clips, id);
      durationMs = clipsLength(clips);
      await saveClips(tx, id, clips);
      // Видеои пештара (баъди хато) аз клипҳои нав аз сар сохта мешавад.
      await tx.media.update({
        where: { id: before.media[0].id },
        data: { objectKey: null, durationMs },
      });
      await tx.reelEdit.updateMany({
        where: { postId: id },
        data: { trimStartMs: 0, trimEndMs: null },
      });
      Object.assign(before.edit ?? {}, { trimStartMs: 0, trimEndMs: null });
    }
    // Субтитр видеоро аз нав намесозад, пас баъди нашр ҳам иваз мешавад (R-167).
    if (deep || input.subtitles !== undefined) {
      const { edit, audioId } = await readEdit(
        tx,
        authorId,
        input,
        durationMs,
        before.edit ?? {},
      );
      if (audioId !== undefined) data.audioId = audioId;
      await tx.reelEdit.upsert({
        where: { postId: id },
        create: { postId: id, ...edit },
        update: edit,
      });
    }
    if (input.trial !== undefined) {
      if (!open) throw appError(409, "CONFLICT");
      data.trial = await readTrial(tx, authorId, input.trial);
    }
    if (input.publishAt !== undefined) {
      if (!OPEN.includes(before.state)) throw appError(409, "CONFLICT");
      data.publishAt = await readPublishAt(tx, authorId, input.publishAt, id);
    }
    if (input.collaborators !== undefined)
      await saveCollaborators(tx, before, input.collaborators);
    else if (
      !deep &&
      !topics &&
      input.subtitles === undefined &&
      !Object.keys(data).length
    )
      throw invalid("caption", "REQUIRED");
    const post = await tx.post.update({ where: { id }, data });
    if (topics) await saveTopics(tx, id, topics);
    if ("caption" in data) {
      await saveTags(tx, id, post.caption);
      if (before.state === "PUBLISHED")
        await notifyCaption(tx, post, before.caption);
    }
    return findOwn(tx, id);
  });
}

export async function publishReel(db, authorId, id) {
  return withTransaction(db, async (tx) => {
    const post = await lockReel(tx, authorId, id);
    if (post.state !== "DRAFT") throw appError(409, "CONFLICT");
    // Дар ин миён ҳисоб Private шуда метавонад.
    await readTrial(tx, authorId, post.trial);
    if (post.remixOfId) await requireOriginal(tx, authorId, post.remixOfId);
    await recheckAudio(tx, post);
    // Вақти дар Draft навишташуда то нашр гузашта метавонад.
    if (post.publishAt)
      await readPublishAt(tx, authorId, post.publishAt.toISOString(), id);
    await tx.media.updateMany({
      where: { postId: id },
      data: { state: "PROCESSING", queuedAt: new Date() },
    });
    // Барои дигарон Reel имрӯз пайдо шуд, на рӯзи навиштани Draft.
    await createPublicationService(tx, "post").transition(
      { id },
      "DRAFT",
      "PROCESSING",
      { createdAt: new Date() },
    );
    return findOwn(tx, id);
  });
}

export async function readReel(db, id, viewerId) {
  const row = await db.post.findFirst({
    where: {
      id,
      kind: "REEL",
      OR: [viewablePosts(viewerId), { authorId: viewerId, state: "DRAFT" }],
    },
    include: postInclude,
  });
  if (!row) throw forbidden();
  return row.authorId === viewerId
    ? findOwn(db, id)
    : withExtra(db, viewerId, toPostDto(row));
}

export async function reelSubtitles(db, id, viewerId) {
  const row = await db.post.findFirst({
    where: { AND: [{ id, kind: "REEL" }, viewablePosts(viewerId)] },
    select: { edit: { select: { subtitles: true } } },
  });
  if (!row) throw forbidden();
  return { subtitles: row.edit?.subtitles ?? [] };
}

export async function draftReels(db, authorId) {
  const rows = await db.post.findMany({
    where: { authorId, kind: "REEL", state: "DRAFT" },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: MAX_DRAFTS,
    include,
  });
  return {
    reels: await withExtras(
      db,
      authorId,
      rows.map((row) => toPostDto(withFirstClip(row))),
    ),
  };
}

// Cover-и Reel-и нашршуда: танҳо акс аз нав сохта мешавад, видео не (010-AC27).
// make(video, image, atMs) файлро месозад ва калидашро медиҳад. removed: калидҳое, ки акнун лозим нестанд.
export async function changeCover(db, authorId, id, cover, make) {
  const load = async (tx) => {
    const row = await tx.post.findUnique({ where: { id }, include });
    if (row?.authorId !== authorId || row.kind !== "REEL") throw forbidden();
    if (!["PUBLISHED", "ARCHIVED"].includes(row.state))
      throw appError(409, "MEDIA_NOT_READY");
    return row;
  };
  const row = await load(db);
  const [media] = row.media;
  const edit = await readCover(db, authorId, cover, media.durationMs, id);
  const image = edit.coverMediaId
    ? await db.media.findUnique({ where: { id: edit.coverMediaId } })
    : null;
  const posterKey = await make(
    media.displayKey ?? media.objectKey,
    image?.objectKey ?? null,
    edit.coverAtMs ?? 0,
  );
  return withTransaction(db, async (tx) => {
    await lockOwn(tx, authorId, id);
    const before = await load(tx);
    await tx.media.update({ where: { id: media.id }, data: { posterKey } });
    await tx.reelEdit.upsert({
      where: { postId: id },
      create: { postId: id, ...edit },
      update: edit,
    });
    const removed = [before.media[0].posterKey];
    const old = before.edit?.coverMediaId;
    if (old && old !== edit.coverMediaId) {
      const file = await tx.media.delete({ where: { id: old } });
      removed.push(file.objectKey);
    }
    return { reel: await findOwn(tx, id), removed: removed.filter(Boolean) };
  });
}

export async function downloadableReel(db, id, viewerId) {
  const row = await db.post.findFirst({
    where: { AND: [{ id, kind: "REEL" }, viewablePosts(viewerId)] },
    include: {
      media: true,
      author: { select: { username: true } },
      remixOf: { select: { allowDownload: true } },
    },
  });
  if (!row || !canDownload(row)) throw forbidden();
  const [media] = row.media;
  return {
    objectKey: media.displayKey ?? media.objectKey,
    mimeType: media.displayMimeType ?? media.mimeType,
    name: `reel-${row.author.username}-${row.id.slice(-6)}.mp4`,
  };
}
