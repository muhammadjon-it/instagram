import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { api, endSession, type ApiError } from "@/shared/api/client";
import { sendFile } from "@/shared/api/upload";
import { refreshOwnPosts, type Post } from "../api";
import { optionsBody, timeProblem } from "../options/values";
import {
  changeItem,
  chosenAspect,
  forgetCaption,
  resetCreate,
  useCreate,
  type Item,
} from "./createStore";
import { sendCover } from "@/features/reels/create/saveReel";
import { deleteDraft, DRAFTS } from "./drafts";
import { applyLook } from "./looks";

const PARALLEL = 2;
const { getState: get, setState: set } = useCreate;
let abort = new AbortController();
// Як калид барои як мазмун: пахши дубора ё ҷавоби гумшуда пости дуюм намесозад.
let lastBody = "";
let lastKey = "";

export const cancelUpload = () => abort.abort();

async function sendItem(item: Item, signal: AbortSignal) {
  try {
    let { uploadId } = item;
    const { body, mimeType } = await applyLook(item);
    if (signal.aborted) return;
    if (!uploadId) {
      ({ id: uploadId } = await api<{ id: string }>("/uploads/init", {
        method: "POST",
        headers: { "idempotency-key": item.uploadKey },
        body: {
          kind: item.isVideo ? "post-video" : "post-image",
          mimeType,
          byteSize: body.size,
          durationMs: item.durationMs,
        },
      }));
      changeItem(item.key, { uploadId });
    }
    await sendFile(
      `/uploads/${uploadId}/content`,
      body,
      (progress) => changeItem(item.key, { progress }),
      signal,
    ).catch((error: ApiError) => {
      if (error.code !== "UPLOAD_ALREADY_RECEIVED") throw error;
    });
    changeItem(item.key, { status: "sent", progress: 1, error: undefined });
  } catch (failure) {
    const error = failure as ApiError;
    if (error.code === "UNAUTHENTICATED") endSession();
    // Хатои 400: худи файл нодуруст аст, такрор фоида надорад.
    const rejected =
      error.status === 400 && error.code !== "MEDIA_SIZE_MISMATCH";
    changeItem(item.key, {
      status: rejected ? "rejected" : "failed",
      progress: 0,
      error: error.messageKey,
    });
  }
}

async function createPost(): Promise<string> {
  const { items, ratio, caption, topics, place, people, music, options } =
    get();
  const covers = new Map<string, { atMs: number } | { mediaId: string }>();
  for (const item of items)
    if (item.isVideo && item.cover)
      covers.set(
        item.key,
        "file" in item.cover
          ? { mediaId: await sendCover(item.cover.file) }
          : item.cover,
      );
  const body = {
    caption,
    topics,
    aspect: chosenAspect(ratio, items),
    media: items.map((item) => ({
      id: item.uploadId,
      ...item.crop,
      alt: item.alt?.trim() || undefined,
      cover: covers.get(item.key),
    })),
    place: place.trim() || undefined,
    people: people.map(({ accountId, itemKey, x, y }) => {
      const file = items.find((item) => item.key === itemKey);
      return file ? { accountId, mediaId: file.uploadId, x, y } : { accountId };
    }),
    ...optionsBody(options),
    audio: music ? { id: music.audio.id, startMs: music.startMs } : undefined,
  };
  const text = JSON.stringify(body);
  if (text !== lastBody) {
    lastBody = text;
    lastKey = crypto.randomUUID();
  }
  try {
    return (
      await api<Post>("/posts", {
        method: "POST",
        headers: { "idempotency-key": lastKey },
        body,
      })
    ).id;
  } catch (failure) {
    // Пост аллакай сохта шуда буд, танҳо ҷавобаш гум шуд.
    const { fieldErrors } = failure as ApiError;
    const media = fieldErrors?.media as { postId?: string } | undefined;
    if (media?.postId) return media.postId;
    throw failure;
  }
}

// То ҷавоби корбар ба саволи «пӯшед?» пост сохта намешавад.
const answered = () =>
  new Promise<void>((resolve) => {
    if (!get().closing) return resolve();
    const stop = useCreate.subscribe(({ closing }) => {
      if (closing) return;
      stop();
      resolve();
    });
  });

async function publish(client: QueryClient) {
  const { phase } = get();
  if (phase !== "caption" && phase !== "interrupted") return;
  // Вақти интихобшуда дар ин миён гузашт: майдон хаторо нишон медиҳад.
  if (timeProblem(get().options.publishAt)) return set({ phase: "caption" });
  abort = new AbortController();
  const { signal } = abort;
  set({ phase: "uploading", error: null });
  const queue = get().items.filter((item) => item.status !== "sent");
  for (const item of queue)
    changeItem(item.key, { status: "waiting", error: undefined });
  await Promise.all(
    Array.from({ length: PARALLEL }, async () => {
      for (let item; !signal.aborted && (item = queue.shift());)
        await sendItem(item, signal);
    }),
  );
  if (signal.aborted) return;
  if (get().items.some((item) => item.status !== "sent"))
    return set({ phase: "interrupted" });
  await answered();
  if (signal.aborted) return;
  set({ phase: "creating" });
  try {
    const { draftId } = get();
    const postId = await createPost();
    forgetCaption();
    if (draftId)
      await deleteDraft(draftId).then(
        () => client.invalidateQueries({ queryKey: DRAFTS }),
        () => {},
      );
    // Равзана дар ин миён пӯшида шуд: ҳолатро навори болои лента нишон медиҳад.
    if (get().open) set({ postId, phase: "processing" });
    else resetCreate();
  } catch (failure) {
    const error = failure as ApiError;
    if (error.code === "UNAUTHENTICATED") endSession();
    set({
      open: true,
      phase: "interrupted",
      error: error.messageKey ?? null,
    });
  }
  await refreshOwnPosts(client);
}

export function usePublish() {
  const client = useQueryClient();
  return () => publish(client);
}
