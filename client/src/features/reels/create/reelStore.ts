import { create } from "zustand";
import type { Audio } from "@/features/posts/api";
import { api, type ApiError } from "@/shared/api/client";
import type { Topic } from "@/shared/i18n/topics";
import { NO_OPTIONS } from "@/features/posts/options/values";
import type { Clip, Cue, Reel, Template } from "../api";
import { readCover, readVideo, type ReelProblem } from "./reelFiles";

export type Source = {
  url: string;
  file?: File; // Draft файли худро аллакай дар сервер дорад
  mimeType: string;
  durationMs: number | null; // null: браузер ин видеоро кушода наметавонад
};
// pick → cut → sound → details → uploading → saving → processing. Дар хато interrupted.
export type ReelPhase =
  | "pick"
  | "cut"
  | "sound"
  | "details"
  | "uploading"
  | "saving"
  | "interrupted"
  | "processing";

const empty = () => ({
  open: false,
  closing: false, // саволи «пӯшед?» кушода аст
  phase: "pick" as ReelPhase,
  reading: false,
  problem: null as ReelProblem | null,
  error: null as ApiError | null,
  dirty: false,

  source: null as Source | null,
  remixOf: null as Reel | null,
  reelId: null as string | null, // Draft ё Reel-и ноком, ки таҳрир мешавад
  failed: false,
  mode: "publish" as "publish" | "draft",

  // Чанд клип (R-165). Холӣ: як видеои оддӣ бо trim.
  clips: [] as Clip[],
  template: null as Template | null,

  trim: { startMs: 0, endMs: 0 },
  look: null as number | null, // лаҳзае, ки пешнамоиш нишон медиҳад (мс аз аввали файл)
  coverAtMs: 0, // аз аввали қисми буридашуда
  coverFile: null as { file?: File; url: string; mediaId?: string } | null,
  audio: null as Audio | null,
  audioLost: false,
  audioStartMs: 0,
  videoVolume: 100,
  audioVolume: 100,

  caption: "",
  topics: [] as Topic[],
  inFeed: true,
  allowDownload: false,
  allowRemix: true,
  allowTemplate: true,
  trial: false,
  subtitles: [] as Cue[],
  options: NO_OPTIONS,
  likes: true,

  uploadKey: "",
  uploadId: null as string | null,
  sent: false,
  progress: 0,
});
export type ReelDraft = ReturnType<typeof empty>;
export const useReelCreate = create(empty);
const { getState: get, setState: set } = useReelCreate;

// Ҳар тағйири корбар. Пеш аз пӯшидан дар бораи он мепурсем.
export const change = (patch: Partial<ReelDraft>) =>
  set({ ...patch, dirty: true });

export function resetReel() {
  const { source, coverFile, clips } = get();
  for (const clip of clips) if (clip.file) URL.revokeObjectURL(clip.url);
  if (source?.file) URL.revokeObjectURL(source.url);
  if (coverFile?.file) URL.revokeObjectURL(coverFile.url);
  set(empty());
}
const busy = () => ["uploading", "saving"].includes(get().phase);

export function openReelCreate(
  start: { audio?: Audio; remixOf?: Reel; template?: Template } = {},
) {
  // Нашри пешина ҳанӯз меравад: равзанааш бармегардад.
  if (busy()) return set({ open: true });
  resetReel();
  set({
    open: true,
    audio: start.template?.audio ?? start.audio ?? null,
    audioStartMs: start.template?.audioStartMs ?? 0,
    template: start.template ?? null,
    remixOf: start.remixOf ?? null,
  });
}
export const remixReel = (reel: Reel) => openReelCreate({ remixOf: reel });

// «Истифодаи шаблон»: аудио ва дарозии клипҳо, видеои аслӣ не (R-168).
export const openTemplate = async (id: string) =>
  openReelCreate({ template: await api<Template>(`/reels/${id}/template`) });

// Draft ё Reel-и ноком аз сервер, ҳатто аз браузери дигар (010-AC24).
export async function openReel(id: string) {
  if (busy()) return set({ open: true });
  resetReel();
  set({ open: true, reading: true });
  try {
    const reel = await api<Reel>(`/reels/${id}`);
    const { edit, media } = reel;
    if (!edit || !get().open) return resetReel();
    const [video] = media;
    const remixOf =
      edit.remixOfId &&
      (await api<Reel>(`/reels/${edit.remixOfId}`).catch(() => null));
    set({
      reading: false,
      phase: "cut",
      reelId: id,
      failed: reel.state === "FAILED",
      source: {
        url: video.url,
        mimeType: video.mimeType,
        durationMs: edit.clips.length ? edit.trim.endMs : video.durationMs,
      },
      remixOf: remixOf || null,
      clips: edit.clips.map(({ media, ...clip }) => ({
        ...clip,
        key: clip.mediaId,
        url: media.url,
        mimeType: media.mimeType,
        isImage: media.mimeType.startsWith("image/"),
        durationMs: media.durationMs ?? 10_000,
      })),
      subtitles: edit.subtitles,
      trial: edit.trial,
      trim: edit.trim,
      look: edit.trim.startMs + edit.cover.atMs,
      coverAtMs: edit.cover.atMs,
      coverFile: edit.cover.mediaId
        ? {
            url: `/api/media/${edit.cover.mediaId}`,
            mediaId: edit.cover.mediaId,
          }
        : null,
      audio: edit.audio.id ? reel.reel.audio : null,
      audioLost: reel.reel.audioLost,
      audioStartMs: edit.audio.startMs,
      videoVolume: edit.audio.videoVolume,
      audioVolume: edit.audio.audioVolume,
      caption: reel.caption ?? "",
      topics: reel.reel.topics,
      inFeed: reel.reel.inFeed,
      allowDownload: reel.reel.allowDownload,
      allowRemix: reel.reel.allowRemix,
      allowTemplate: reel.reel.allowTemplate,
      options: {
        aiLabel: reel.aiLabel,
        audience: reel.commentsOff ? "NOBODY" : reel.commentAudience,
        publishAt: reel.publishAt ?? null,
        collaborators: reel.collaborators,
      },
      likes: !reel.likesHidden,
      sent: true,
    });
  } catch (error) {
    set({ reading: false, error: error as ApiError });
  }
}

export async function chooseVideo(file?: File) {
  if (!file || get().reading) return;
  set({ reading: true, problem: null, error: null });
  const result = await readVideo(file);
  if (!get().open) {
    if (!("code" in result)) URL.revokeObjectURL(result.url);
    return set({ reading: false });
  }
  if ("code" in result) return set({ reading: false, problem: result });
  set({
    reading: false,
    dirty: true,
    phase: "cut",
    source: {
      url: result.url,
      file: result.file,
      mimeType: result.mimeType,
      durationMs: result.durationMs ?? null,
    },
    trim: { startMs: 0, endMs: result.durationMs ?? 0 },
    look: 0,
    uploadKey: crypto.randomUUID(),
    uploadId: null,
    sent: false,
    progress: 0,
  });
}

export async function chooseCover(file?: File) {
  if (!file) return;
  set({ problem: null });
  const result = await readCover(file);
  if ("code" in result) return set({ problem: result });
  const { coverFile } = get();
  if (coverFile?.file) URL.revokeObjectURL(coverFile.url);
  change({ coverFile: { file: result.file, url: result.url } });
}

// Лаҳзаи муқова дар дохили қисми буридашуда мемонад.
export function setTrim(startMs: number, endMs: number) {
  const { trim, coverAtMs } = get();
  change({
    trim: { startMs, endMs },
    look: startMs !== trim.startMs ? startMs : endMs,
    coverAtMs: Math.min(coverAtMs, endMs - startMs),
  });
}
