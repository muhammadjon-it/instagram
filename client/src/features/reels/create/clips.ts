import { readFile } from "@/features/posts/create/files";
import type { Clip, Transition } from "../api";
import { useReelCreate } from "./reelStore";

const { getState: get, setState: set } = useReelCreate;
const LIMITS = { image: 20, video: 300, seconds: 180 };
export const MAX_CLIPS = 20;
export const MAX_TOTAL_MS = 180_000;
export const MAX_PHOTO_MS = 10_000;
const PHOTO_MS = 3000;
export const SPEEDS = [0.5, 1, 2, 3];
export const TRANSITIONS: Transition[] = ["CUT", "BLACK", "WHITE"];
export const CLIP_ACCEPT =
  "image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm,.mov";

export const clipLength = (clip: Pick<Clip, "startMs" | "endMs" | "speed">) =>
  Math.round((clip.endMs - clip.startMs) / clip.speed);
export const clipsLength = (clips: Clip[]) =>
  clips.reduce((sum, clip) => sum + clipLength(clip), 0);

// Рӯйхати нав: давомнокии умумӣ ва кадри муқова ҳамроҳаш иваз мешаванд.
export function setClips(clips: Clip[], dirty = true) {
  const total = clipsLength(clips);
  const video = clips.find((clip) => !clip.isImage);
  set({
    clips,
    trim: { startMs: 0, endMs: total },
    coverAtMs: Math.min(get().coverAtMs, total),
    source: clips.length
      ? { url: video?.url ?? "", mimeType: "video/mp4", durationMs: total }
      : null,
    look: Math.min(get().look ?? 0, total),
    ...(dirty && { dirty: true }),
    ...(!clips.length && { phase: "pick" as const, dirty: false }),
  });
}

// Видеои ягона ба клипи якум табдил меёбад, вақте корбар дуюмро илова мекунад.
function current(): Clip[] {
  const { clips, source, trim } = get();
  if (clips.length || !source?.file || !source.durationMs) return clips;
  return [
    {
      key: crypto.randomUUID(),
      url: source.url,
      file: source.file,
      mimeType: source.mimeType,
      isImage: false,
      durationMs: source.durationMs,
      startMs: trim.startMs,
      endMs: trim.endMs,
      speed: 1,
      transition: "CUT",
    },
  ];
}
// Клипҳоро аз видеои ягона ҳам сохтан мумкин аст, ҳатто бе файли дуюм (барои суръат).
export const splitToClips = () => setClips(current());

export async function addClips(files: File[]) {
  if (!files.length || get().reading) return;
  set({ reading: true, problem: null, error: null });
  const clips = [...current()];
  const { template } = get();
  // Шаблон шумораи клипҳоро муайян мекунад (R-168).
  const max = template?.slots.length ?? MAX_CLIPS;
  for (const file of files) {
    if (clips.length >= max) {
      set({ problem: { name: file.name, code: "tooMany", limit: max } });
      break;
    }
    const info = await readFile(file, LIMITS);
    if ("code" in info) {
      set({
        problem: info.code === "type" ? { ...info, code: "clipType" } : info,
      });
      continue;
    }
    if (info.isVideo && !info.durationMs) {
      URL.revokeObjectURL(info.url);
      set({ problem: { name: file.name, code: "broken", limit: 0 } });
      continue;
    }
    const slot = template?.slots[clips.length];
    const durationMs = info.isVideo ? info.durationMs! : MAX_PHOTO_MS;
    const wanted = slot?.lengthMs ?? (info.isVideo ? durationMs : PHOTO_MS);
    clips.push({
      key: crypto.randomUUID(),
      url: info.url,
      file: info.file,
      mimeType: info.mimeType,
      isImage: !info.isVideo,
      durationMs,
      startMs: 0,
      endMs: Math.min(durationMs, wanted),
      speed: 1,
      transition: slot?.transition ?? "CUT",
    });
  }
  set({ reading: false });
  if (!get().open)
    return clips.forEach((clip) => clip.file && URL.revokeObjectURL(clip.url));
  if (!clips.length) return;
  setClips(clips);
  if (get().phase === "pick") set({ phase: "cut", look: 0 });
}

export function updateClip(key: string, patch: Partial<Clip>) {
  setClips(
    get().clips.map((clip) =>
      clip.key === key ? { ...clip, ...patch } : clip,
    ),
  );
}
export function moveClip(index: number, step: number) {
  const clips = [...get().clips];
  const to = index + step;
  if (to < 0 || to >= clips.length) return;
  [clips[index], clips[to]] = [clips[to], clips[index]];
  setClips(clips);
}
export function removeClip(key: string) {
  const { clips } = get();
  const gone = clips.find((clip) => clip.key === key);
  if (gone?.file) URL.revokeObjectURL(gone.url);
  setClips(clips.filter((clip) => clip.key !== key));
}
// Кадом клип ва кадом лаҳзаи он дар вақти умумии ms аст.
export function clipAt(clips: Clip[], ms: number) {
  let left = ms;
  for (const [index, clip] of clips.entries()) {
    const length = clipLength(clip);
    if (left < length || index === clips.length - 1)
      return {
        index,
        atMs: clip.startMs + Math.min(left, length) * clip.speed,
      };
    left -= length;
  }
  return { index: 0, atMs: 0 };
}
