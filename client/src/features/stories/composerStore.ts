import type { QueryClient } from "@tanstack/react-query";
import { create } from "zustand";
import type { Post } from "@/features/posts/api";
import {
  readFile,
  type FileInfo,
  type FileProblem,
} from "@/features/posts/create/files";
import type { Music } from "@/features/posts/create/MusicPicker";
import { deleteDraft } from "@/features/posts/create/drafts";
import { api, endSession, type ApiError } from "@/shared/api/client";
import { sendFile } from "@/shared/api/upload";
import {
  refreshStories,
  type Audience,
  type ElementInput,
  type Story,
  type StoryElement,
} from "./api";
import { makeLayout } from "./layout";

// Ҳадҳои Story (008-AC3): 100 МБ, видео 60 сония.
const LIMITS = { image: 100, video: 100, seconds: 60 };

export type Placed = { key: string; element: ElementInput };
// edit → uploading → creating → processing. Хато ба edit бармегардонад ва ҳама чиз мемонад.
type Phase = "edit" | "uploading" | "creating" | "processing";

const empty = () => ({
  open: false,
  closing: false, // саволи «партофта шавад?» кушода аст
  phase: "edit" as Phase,
  post: null as Post | null,
  file: null as FileInfo | null,
  reading: false,
  problem: null as FileProblem | null,
  elements: [] as Placed[],
  // Қадамҳои Undo ва Redo (020-AC9)
  past: [] as Placed[][],
  future: [] as Placed[][],
  boomerang: false,
  // Story-и нашршуда, ки таҳрир мешавад (R-162)
  editId: null as string | null,
  music: null as Music | null,
  draftId: null as string | null,
  draftMediaId: null as string | null,
  audience: "ALL" as Audience,
  listId: null as string | null, // рӯйхати худӣ, агар audience LIST бошад
  aiLabel: false,
  progress: 0,
  uploadId: null as string | null,
  uploadKey: "",
  sent: false,
  error: null as ApiError | null,
  storyId: null as string | null,
});
export const useComposer = create(empty);
const { getState: get, setState: set } = useComposer;
let abort = new AbortController();
// Як калид барои як мазмун: такрор Story-и дуюм намесозад (008-AC4).
let lastBody = "";
let lastKey = "";

export function openComposer(post: Post | null = null, element?: ElementInput) {
  // Нашри пешина ҳанӯз меравад: равзанааш бармегардад.
  if (get().phase !== "edit") return set({ open: true });
  resetComposer();
  set({
    open: true,
    post,
    elements: element ? [{ key: crypto.randomUUID(), element }] : [],
  });
}

const toInput = ({ ...element }: StoryElement): ElementInput =>
  element.kind === "MENTION"
    ? {
        kind: "MENTION",
        id: element.id,
        x: element.x,
        y: element.y,
        accountId: element.account.id,
        username: element.account.username,
      }
    : element.kind === "ADD_YOURS"
      ? { ...element, chainId: element.chainId ?? undefined }
      : element.kind === "QUIZ"
        ? { ...element, correct: element.correct ?? 0 }
        : element;

// Таҳрири Story-и нашршуда: файл мемонад, элементҳо ва мусиқӣ иваз мешаванд.
export function openStoryEdit(story: Story) {
  if (get().phase !== "edit") return set({ open: true });
  resetComposer();
  const { media, post, audio } = story;
  const mimeType = media?.mimeType ?? "";
  set({
    open: true,
    editId: story.id,
    file: media && {
      file: new File([], story.author.username, { type: mimeType }),
      mimeType,
      isVideo: mimeType.startsWith("video/"),
      url: media.url,
      size: null,
    },
    post:
      post &&
      ({ ...post, media: post.media ? [post.media] : [] } as unknown as Post),
    elements: story.elements.map((element) => ({
      key: element.id,
      element: toInput(element),
    })),
    music: audio ? { audio, startMs: audio.startMs } : null,
    audience: story.audience,
  });
}
export function resetComposer() {
  abort.abort();
  const { file } = get();
  if (file) URL.revokeObjectURL(file.url);
  set(empty());
}

export async function chooseFile(file?: File) {
  if (!file || get().reading) return;
  set({ reading: true, problem: null });
  const result = await readFile(file, LIMITS);
  if (!get().open) {
    if (!("code" in result)) URL.revokeObjectURL(result.url);
    return set({ reading: false });
  }
  if ("code" in result) return set({ reading: false, problem: result });
  set({
    reading: false,
    file: result,
    uploadId: null,
    uploadKey: crypto.randomUUID(),
    sent: false,
    progress: 0,
  });
}

export async function chooseLayout(files: File[]) {
  if (get().reading) return true;
  set({ reading: true, problem: null });
  const file = await makeLayout(files);
  set({ reading: false });
  if (!file || !get().open) return Boolean(file);
  await chooseFile(file);
  return true;
}

// Файли бо эффекти дигар боркардашуда аз нав меравад.
export const setBoomerang = (boomerang: boolean) =>
  set({
    boomerang,
    uploadId: null,
    uploadKey: crypto.randomUUID(),
    sent: false,
    progress: 0,
  });

const STEPS = 50;
let lastTag = "";
let lastAt = 0;
// Кашидан ва лағжонак садҳо тағйир медиҳанд: пайдарпайи онҳо як қадами Undo аст.
function remember(tag: string) {
  const now = Date.now();
  const joined = tag === lastTag && now - lastAt < 700;
  lastTag = tag;
  lastAt = now;
  if (joined) return;
  set(({ past, elements }) => ({
    past: [...past.slice(-STEPS), elements],
    future: [],
  }));
}
export function undo() {
  const { past, elements, future } = get();
  if (!past.length) return;
  lastTag = "";
  set({
    past: past.slice(0, -1),
    elements: past.at(-1),
    future: [elements, ...future],
  });
}
export function redo() {
  const { past, elements, future } = get();
  if (!future.length) return;
  lastTag = "";
  set({
    past: [...past, elements],
    elements: future[0],
    future: future.slice(1),
  });
}

export function saveElement(key: string | null, element: ElementInput) {
  // Ҳар хати қалам қадами худ аст.
  remember(
    key && element.kind !== "DRAW" ? `save:${key}` : crypto.randomUUID(),
  );
  set(({ elements }) => ({
    elements: key
      ? elements.map((item) => (item.key === key ? { key, element } : item))
      : [...elements, { key: crypto.randomUUID(), element }],
  }));
}
export const removeElement = (key: string) => {
  remember(`remove:${key}`);
  set(({ elements }) => ({
    elements: elements.filter((item) => item.key !== key),
  }));
};
export const moveElement = (key: string, x: number, y: number) => {
  remember(`move:${key}`);
  const inside = (value: number) => Math.min(1, Math.max(0, value));
  set(({ elements }) => ({
    elements: elements.map((item) =>
      item.key === key
        ? { key, element: { ...item.element, x: inside(x), y: inside(y) } }
        : item,
    ),
  }));
};

async function upload(signal: AbortSignal) {
  const { file, uploadKey, boomerang } = get();
  if (!file || get().sent) return;
  let { uploadId } = get();
  if (!uploadId) {
    ({ id: uploadId } = await api<{ id: string }>("/uploads/init", {
      method: "POST",
      headers: { "idempotency-key": uploadKey },
      body: {
        kind: "story",
        mimeType: file.mimeType,
        byteSize: file.file.size,
        durationMs: file.durationMs,
        effect: boomerang && file.isVideo ? "BOOMERANG" : undefined,
      },
    }));
    if (signal.aborted) return;
    set({ uploadId });
  }
  await sendFile(
    `/uploads/${uploadId}/content`,
    file.file,
    (progress) => signal.aborted || set({ progress }),
    signal,
  ).catch((error: ApiError) => {
    if (error.code !== "UPLOAD_ALREADY_RECEIVED") throw error;
  });
  if (signal.aborted) return;
  await api(`/uploads/${uploadId}/complete`, { method: "POST" });
  if (!signal.aborted) set({ sent: true, progress: 1 });
}

// То ҷавоби корбар ба саволи «партофта шавад?» Story сохта намешавад (008-AC6).
const answered = () =>
  new Promise<void>((resolve) => {
    if (!get().closing) return resolve();
    const stop = useComposer.subscribe(({ closing }) => {
      if (closing) return;
      stop();
      resolve();
    });
  });

export async function saveStoryEdit(client: QueryClient, onDone: () => void) {
  const { editId, elements, music } = get();
  if (get().phase !== "edit" || !editId) return;
  set({ phase: "creating", error: null });
  try {
    await api(`/stories/${editId}`, {
      method: "PATCH",
      body: {
        elements: elements.map(({ element }) => element),
        audio: music ? { id: music.audio.id, startMs: music.startMs } : null,
      },
    });
    resetComposer();
    onDone();
    client.removeQueries({ queryKey: ["story-set"] });
    await refreshStories(client);
  } catch (failure) {
    const error = failure as ApiError;
    if (error.code === "UNAUTHENTICATED") endSession();
    set({ open: true, phase: "edit", error });
  }
}

export async function publishStory(client: QueryClient, onDone: () => void) {
  if (get().phase !== "edit") return;
  abort = new AbortController();
  const { signal } = abort;
  set({ phase: "uploading", error: null });
  try {
    await upload(signal);
    await answered();
    if (signal.aborted) return;
    set({ phase: "creating" });
    const {
      post,
      uploadId,
      audience,
      listId,
      aiLabel,
      elements,
      music,
      draftId,
    } = get();
    const body = {
      ...(post ? { postId: post.id } : { mediaId: uploadId }),
      audience,
      ...(listId && { listId }),
      aiLabel,
      elements: elements.map(({ element }) => element),
      audio: music ? { id: music.audio.id, startMs: music.startMs } : undefined,
    };
    const text = JSON.stringify(body);
    if (text !== lastBody) {
      lastBody = text;
      lastKey = crypto.randomUUID();
    }
    const story = await api<Story>("/stories", {
      method: "POST",
      headers: { "idempotency-key": lastKey },
      body,
    });
    lastBody = "";
    if (draftId) await deleteDraft(draftId).catch(() => {});
    if (story.state === "PUBLISHED") {
      resetComposer();
      onDone();
    } else if (get().open) set({ phase: "processing", storyId: story.id });
    else resetComposer();
    await refreshStories(client);
  } catch (failure) {
    if (signal.aborted) return;
    const error = failure as ApiError;
    if (error.code === "UNAUTHENTICATED") endSession();
    // Боргузории рад ё гумшуда аз нав сар мешавад.
    const lost =
      error.code === "MEDIA_PROCESSING_FAILED" ||
      (!get().sent && error.status !== 0);
    const restart = lost
      ? { uploadId: null, uploadKey: crypto.randomUUID(), sent: false }
      : {};
    set({ open: true, phase: "edit", error, ...restart });
  }
}
