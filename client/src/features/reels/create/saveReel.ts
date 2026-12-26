import type { QueryClient } from "@tanstack/react-query";
import { refreshOwnPosts, type Audio } from "@/features/posts/api";
import { optionsBody } from "@/features/posts/options/values";
import { api, endSession, type ApiError } from "@/shared/api/client";
import { sendFile } from "@/shared/api/upload";
import { DRAFTS, type Reel } from "../api";
import type { AudioFile } from "./reelFiles";
import { resetReel, useReelCreate } from "./reelStore";

const { getState: get, setState: set } = useReelCreate;
let abort = new AbortController();
export const cancelReel = () => abort.abort();

// Файлро мефиристад. onId: такрор аз ҳамон ҷо давом мекунад.
async function put(
  body: Record<string, unknown>,
  file: Blob,
  {
    key = crypto.randomUUID(),
    id,
    onId,
    onProgress = () => {},
    signal = new AbortController().signal,
  }: {
    key?: string;
    id?: string | null;
    onId?: (id: string) => void;
    onProgress?: (part: number) => void;
    signal?: AbortSignal;
  } = {},
) {
  const uploadId =
    id ??
    (
      await api<{ id: string }>("/uploads/init", {
        method: "POST",
        headers: { "idempotency-key": key },
        body: { ...body, byteSize: file.size },
      })
    ).id;
  onId?.(uploadId);
  await sendFile(
    `/uploads/${uploadId}/content`,
    file,
    onProgress,
    signal,
  ).catch((error: ApiError) => {
    if (error.code !== "UPLOAD_ALREADY_RECEIVED") throw error;
  });
  return uploadId;
}

export const sendCover = (file: File) =>
  put({ kind: "reel-cover", mimeType: file.type }, file);

// Аудиои худ: файл, баъд ном. Он дарҳол дар Saved аст (010-AC21).
export async function sendAudio(
  { file, mimeType, durationMs }: AudioFile,
  title: string,
  onProgress: (part: number) => void,
) {
  const mediaId = await put({ kind: "audio", mimeType, durationMs }, file, {
    onProgress,
  });
  return api<Audio>("/audio", { method: "POST", body: { mediaId, title } });
}

async function sendVideo(signal: AbortSignal) {
  const { source, uploadKey, uploadId, sent } = get();
  if (sent || !source?.file) return;
  await put(
    {
      kind: "reel",
      mimeType: source.mimeType,
      durationMs: source.durationMs ?? undefined,
    },
    source.file,
    {
      key: uploadKey,
      id: uploadId,
      onId: (id) => signal.aborted || set({ uploadId: id }),
      onProgress: (progress) => signal.aborted || set({ progress }),
      signal,
    },
  );
  if (!signal.aborted) set({ sent: true, progress: 1 });
}

// То ҷавоби корбар ба саволи «пӯшед?» Reel сохта намешавад.
const answered = () =>
  new Promise<void>((resolve) => {
    if (!get().closing) return resolve();
    const stop = useReelCreate.subscribe(({ closing }) => {
      if (closing) return;
      stop();
      resolve();
    });
  });

function readBody() {
  const s = get();
  return {
    caption: s.caption,
    topics: s.topics,
    inFeed: s.inFeed,
    allowDownload: s.allowDownload,
    allowRemix: s.allowRemix,
    ...optionsBody(s.options),
    likesHidden: !s.likes,
    // Бе пешнамоиш дарозиро танҳо сервер медонад.
    ...(s.source?.durationMs && { trim: s.trim }),
    cover: s.coverFile
      ? { mediaId: s.coverFile.mediaId }
      : { atMs: s.coverAtMs },
    audio: {
      id: s.audio?.id ?? null,
      startMs: s.audioStartMs,
      videoVolume: s.videoVolume,
      audioVolume: s.audioVolume,
    },
  };
}
// Як калид барои як мазмун: такрор Reel-и дуюм намесозад.
let lastBody = "";
let lastKey = "";
async function createReel(draft: boolean) {
  const { uploadId, remixOf } = get();
  const body = {
    ...readBody(),
    mediaId: uploadId,
    remixOfId: remixOf?.id ?? null,
    draft,
  };
  const text = JSON.stringify(body);
  if (text !== lastBody) [lastBody, lastKey] = [text, crypto.randomUUID()];
  try {
    const { id } = await api<Reel>("/reels", {
      method: "POST",
      headers: { "idempotency-key": lastKey },
      body,
    });
    return id;
  } catch (failure) {
    // Reel аллакай сохта шуда буд, танҳо ҷавобаш гум шуд.
    const media = (failure as ApiError).fieldErrors?.mediaId as
      { postId?: string } | undefined;
    if (media?.postId) return media.postId;
    throw failure;
  }
}
async function updateReel(id: string, draft: boolean) {
  await api(`/reels/${id}`, { method: "PATCH", body: readBody() });
  if (draft) return id;
  await api(get().failed ? `/posts/${id}/retry` : `/reels/${id}/publish`, {
    method: "POST",
  });
  return id;
}

// mode draft: сиёҳнавис дар сервер. publish: сервер видеоро коркард ва нашр мекунад.
export async function saveReel(
  client: QueryClient,
  mode: "publish" | "draft",
  onDraft: () => void,
) {
  if (["uploading", "saving", "processing"].includes(get().phase)) return;
  abort = new AbortController();
  const { signal } = abort;
  set({ phase: "uploading", mode, error: null });
  try {
    await sendVideo(signal);
    const { coverFile } = get();
    if (coverFile?.file && !coverFile.mediaId && !signal.aborted) {
      const mediaId = await sendCover(coverFile.file);
      set({ coverFile: { ...coverFile, mediaId } });
    }
    await answered();
    if (signal.aborted) return;
    set({ phase: "saving" });
    const { reelId } = get();
    const draft = mode === "draft";
    const id = reelId
      ? await updateReel(reelId, draft)
      : await createReel(draft);
    client.invalidateQueries({ queryKey: DRAFTS });
    client.invalidateQueries({ queryKey: ["post", id] });
    if (draft) {
      resetReel();
      onDraft();
    } else if (get().open)
      set({ phase: "processing", reelId: id, dirty: false });
    else resetReel();
    await refreshOwnPosts(client);
  } catch (failure) {
    if (signal.aborted) return;
    const error = failure as ApiError;
    if (error.code === "UNAUTHENTICATED") endSession();
    // Садои интихобшуда гум шуд: корбар дигарашро интихоб мекунад (010-AC25).
    if (error.code === "AUDIO_UNAVAILABLE")
      return set({ open: true, phase: "sound", audio: null, audioLost: true });
    // Файли радшуда аз нав фиристода мешавад.
    const restart =
      !get().sent && error.status !== 0
        ? { uploadId: null, uploadKey: crypto.randomUUID() }
        : {};
    set({ open: true, phase: "interrupted", error, ...restart });
  }
}
