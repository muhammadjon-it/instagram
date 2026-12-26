import { appError, invalid } from "../utils/errors.js";
import { readText } from "./caption.js";
import { readMusic } from "./postDetails.js";

const AUDIENCES = ["EVERYONE", "FOLLOWERS", "FOLLOWING"];
const FLAGS = ["likesHidden", "commentsOff", "aiLabel", "repostsOff"];
const MAX_ALT = 200;

// Интихоби муаллиф барои пост ва Reel, ҳангоми нашр ва баъд аз он. Танҳо майдонҳои фиристодашуда.
export function readOptions(input) {
  const data = {};
  const audience = input.commentAudience;
  if (audience !== undefined) {
    // «Ҳеҷ кас» ба хомӯшии шарҳҳо баробар аст (018-AC23).
    if (audience === "NOBODY") data.commentsOff = true;
    else if (AUDIENCES.includes(audience)) {
      data.commentAudience = audience;
      data.commentsOff = false;
    } else throw invalid("commentAudience");
  }
  for (const flag of FLAGS)
    if (input[flag] !== undefined) {
      if (typeof input[flag] !== "boolean") throw invalid(flag);
      data[flag] = input[flag];
    }
  return data;
}

export const readAlt = (value) =>
  value === undefined || value === null
    ? null
    : readText(value, "alt", MAX_ALT);

// { mediaId: матн }: танҳо аксҳои ҳамин пост (018-AC9).
export async function saveAlts(tx, postId, input) {
  if (input === null || typeof input !== "object" || Array.isArray(input))
    throw invalid("alts");
  for (const [id, text] of Object.entries(input)) {
    const { count } = await tx.media.updateMany({
      where: { id, postId, mimeType: { startsWith: "image/" } },
      data: { alt: readAlt(text) },
    });
    if (!count) throw invalid("alts");
  }
}

// audio: { id, startMs } аудиои нав, { muted: true } хомӯш, { original: true } садои аслӣ (018-AC13).
// Садои Reel дар дохили видео аст, пас онро pipeline аз нав месозад.
export async function readNewAudio(tx, post, input) {
  if (input === null || typeof input !== "object") throw invalid("audio");
  const { muted, original } = input;
  const music =
    muted === true || original === true
      ? { audioId: null, audioStartMs: 0 }
      : await readMusic(tx, post.authorId, input);
  if (post.kind !== "REEL") return { ...music, soundOff: original !== true };
  if (!["PUBLISHED", "ARCHIVED", "SCHEDULED"].includes(post.state))
    throw appError(409, "MEDIA_NOT_READY");
  const volume = original === true ? 100 : 0;
  return {
    nextAudio: {
      audioId: music.audioId,
      edit: {
        withAudio: Boolean(music.audioId),
        audioStartMs: music.audioStartMs,
        videoVolume: volume,
        audioVolume: music.audioId ? 100 : volume,
      },
    },
    audioQueuedAt: new Date(),
    audioFailed: false,
  };
}
