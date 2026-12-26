import { mediaRules } from "../media/validate.js";
import { appError, forbidden, invalid } from "../utils/errors.js";
import { viewablePosts } from "./access.js";
import { audioInclude, toAudio, usableAudio } from "./audioAccess.js";
import { toMedia } from "./publication.js";

const MAX_CLIPS = 20;
const MIN_CLIP_MS = 100;
// Акс то 10 сония нишон дода мешавад [ASSUMPTION].
const MAX_PHOTO_MS = 10_000;
const SPEEDS = [0.5, 1, 2, 3];
const TRANSITIONS = ["CUT", "BLACK", "WHITE"];
const KINDS = ["reel", "reel-photo"];

export const clipLength = ({ startMs, endMs, speed }) =>
  Math.round((endMs - startMs) / speed);
export const clipsLength = (clips) =>
  clips.reduce((sum, clip) => sum + clipLength(clip), 0);

export const clipsInclude = {
  orderBy: { position: "asc" },
  include: { media: true },
};
export const toClip = (row) => ({
  mediaId: row.mediaId,
  media: toMedia(row.media),
  startMs: row.startMs,
  endMs: row.endMs,
  speed: row.speed,
  transition: row.transition,
});

function readClip(input, media) {
  const isImage = media.mimeType.startsWith("image/");
  const max = isImage ? MAX_PHOTO_MS : media.durationMs;
  const { startMs = 0, endMs = max, speed = 1, transition = "CUT" } = input;
  if (
    ![startMs, endMs].every(Number.isInteger) ||
    startMs < 0 ||
    endMs > max ||
    endMs - startMs < Math.min(MIN_CLIP_MS, max)
  )
    throw invalid("clips");
  if (!SPEEDS.includes(speed) || !TRANSITIONS.includes(transition))
    throw invalid("clips");
  return { mediaId: media.id, startMs, endMs, speed, transition };
}

// Рӯйхати пурраи клипҳо бо тартиби муаллиф (022-AC1). postId: Reel-и худи онҳо ҳангоми таҳрир.
export async function readClips(tx, authorId, input, postId = null) {
  if (!Array.isArray(input) || !input.length) throw invalid("clips");
  if (input.length > MAX_CLIPS) throw invalid("clips", "MAX");
  const ids = input.map((clip) => clip?.mediaId);
  if (
    !ids.every((id) => typeof id === "string") ||
    new Set(ids).size !== ids.length
  )
    throw invalid("clips");
  // Тартиби якхелаи қулф: ду Reel як файлро якбора намегиранд.
  for (const id of ids.toSorted())
    await tx.$queryRaw`SELECT "id" FROM "Media" WHERE "id" = ${id} FOR UPDATE`;
  const rows = await tx.media.findMany({
    where: { id: { in: ids }, ownerId: authorId },
    include: { reelClip: { select: { postId: true } } },
  });
  if (rows.length !== ids.length) throw forbidden();
  const clips = input.map((clip) => {
    const media = rows.find(({ id }) => id === clip.mediaId);
    if (!KINDS.includes(media.kind)) throw invalid("clips", "WRONG_KIND");
    if (!media.objectKey) throw appError(409, "UPLOAD_INCOMPLETE");
    const used = media.reelClip?.postId;
    if (media.postId || (used && used !== postId))
      throw appError(409, "MEDIA_ALREADY_USED", {
        mediaId: { code: "USED", ...(used && { postId: used }) },
      });
    return readClip(clip, media);
  });
  const total = clipsLength(clips);
  if (total > mediaRules.reel.maxDurationMs)
    throw appError(400, "MEDIA_DURATION_LIMIT", {
      clips: { code: "MAX", limit: mediaRules.reel.maxDurationMs },
    });
  if (total < 1000) throw invalid("clips", "TOO_SHORT");
  return clips;
}

export async function saveClips(tx, postId, clips) {
  await tx.reelClip.deleteMany({ where: { postId } });
  await tx.reelClip.createMany({
    data: clips.map((clip, position) => ({ ...clip, postId, position })),
  });
}

// Аз шаблон танҳо аудио ва дарозиҳо мераванд, видео не (022-AC8).
export const canTemplate = (row) =>
  row.state === "PUBLISHED" &&
  row.author.visibility === "PUBLIC" &&
  row.allowTemplate &&
  !row.remixOf;

export async function readTemplate(db, id, viewerId) {
  const row = await db.post.findFirst({
    where: { AND: [{ id, kind: "REEL" }, viewablePosts(viewerId)] },
    include: {
      media: true,
      edit: true,
      clips: { orderBy: { position: "asc" } },
      author: { select: { username: true, visibility: true } },
      remixOf: { select: { id: true } },
      ownAudio: { select: { id: true } },
    },
  });
  if (!row) throw forbidden();
  if (!canTemplate(row)) throw appError(409, "TEMPLATE_UNAVAILABLE");
  const audioId = row.audioId ?? row.ownAudio?.id;
  const audio =
    audioId &&
    (await db.audio.findFirst({
      where: { AND: [{ id: audioId }, usableAudio(viewerId)] },
      include: audioInclude,
    }));
  return {
    id,
    username: row.author.username,
    audio: audio ? toAudio(audio) : null,
    audioStartMs: row.audioId ? (row.edit?.audioStartMs ?? 0) : 0,
    slots: row.clips.length
      ? row.clips.map((clip) => ({
          lengthMs: clipLength(clip),
          transition: clip.transition,
        }))
      : [{ lengthMs: row.media[0].durationMs, transition: "CUT" }],
  };
}
