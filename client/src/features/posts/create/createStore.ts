import { create } from "zustand";
import type { Topic } from "@/shared/i18n/topics";
import { NO_OPTIONS } from "../options/values";
import type { Music } from "./MusicPicker";
import { CENTRE, originalAspect, type Crop } from "./crop";
import { MAX_FILES, readFile, type FileInfo, type FileProblem } from "./files";
import { PLAIN, type Look } from "./looks";

export type Item = FileInfo & {
  key: string;
  crop: Crop;
  look: Look;
  uploadKey: string; // калиди такрор: бо намуди нави акс калиди нав
  uploadId?: string;
  progress: number;
  status: "waiting" | "sent" | "failed" | "rejected";
  error?: string; // messageKey
  cover?: { atMs: number } | { file: File }; // танҳо видео
  draftMediaId?: string; // файли аслӣ дар Draft
  alt?: string; // тавсифи акс
};
export type Person = {
  accountId: string;
  username: string;
  itemKey?: string; // танҳо акс
  x?: number;
  y?: number;
};
export type Ratio = "original" | "1:1" | "4:5" | "16:9";
export const RATIOS: Record<Ratio, number | null> = {
  original: null,
  "1:1": 1,
  "4:5": 0.8,
  "16:9": 16 / 9,
};
// edit → filter → caption → uploading → creating → processing. interrupted: Retry лозим аст.
export type Phase =
  | "edit"
  | "filter"
  | "caption"
  | "uploading"
  | "interrupted"
  | "creating"
  | "processing";

const empty = () => ({
  open: false,
  closing: false, // саволи «пӯшед?» кушода аст
  phase: "edit" as Phase,
  items: [] as Item[],
  selected: 0,
  ratio: "original" as Ratio,
  caption: "",
  topics: [] as Topic[],
  place: "",
  people: [] as Person[],
  music: null as Music | null,
  options: NO_OPTIONS,
  draftId: null as string | null,
  problems: [] as FileProblem[],
  tooMany: false,
  reading: false,
  postId: null as string | null,
  error: null as string | null,
});
export const useCreate = create(empty);
const { getState: get, setState: set } = useCreate;

// Тавсиф баъди вуруди дубора дар ҳамон tab мемонад, барои ҳар ҳисоб алоҳида.
let captionKey = "";
export function openCreate(accountId: string) {
  if (get().open) return;
  captionKey = `caption:${accountId}`;
  set({ open: true, caption: sessionStorage.getItem(captionKey) ?? "" });
}
export function setCaption(caption: string) {
  sessionStorage.setItem(captionKey, caption);
  set({ caption });
}
export const forgetCaption = () => sessionStorage.removeItem(captionKey);

export function resetCreate() {
  for (const item of get().items) URL.revokeObjectURL(item.url);
  set(empty());
}

export async function addFiles(files: File[]) {
  if (!files.length) return;
  set({ reading: true, problems: [], tooMany: false });
  const results = await Promise.all(files.map((file) => readFile(file)));
  const problems = results.filter((r): r is FileProblem => "code" in r);
  const good = results.filter((r): r is FileInfo => !("code" in r));
  const { items, open } = get();
  const free = open ? MAX_FILES - items.length : 0;
  for (const extra of good.slice(free)) URL.revokeObjectURL(extra.url);
  if (!open) return;
  set({
    reading: false,
    problems,
    tooMany: good.length > free,
    items: [
      ...items,
      ...good.slice(0, free).map((info): Item => ({
        ...info,
        key: crypto.randomUUID(),
        crop: CENTRE,
        look: PLAIN,
        uploadKey: crypto.randomUUID(),
        progress: 0,
        status: "waiting",
      })),
    ],
  });
}

export const changeItem = (key: string, change: Partial<Item>) =>
  set(({ items }) => ({
    items: items.map((item) =>
      item.key === key ? { ...item, ...change } : item,
    ),
  }));

export function removeItem(key: string) {
  const { items, selected } = get();
  const gone = items.find((item) => item.key === key);
  if (gone) URL.revokeObjectURL(gone.url);
  const rest = items.filter((item) => item.key !== key);
  set({
    items: rest,
    people: get().people.filter((one) => one.itemKey !== key),
    selected: Math.max(0, Math.min(selected, rest.length - 1)),
    tooMany: false,
    ...(rest.length ? {} : { phase: "edit" as Phase }),
  });
}

export function moveItem(from: number, to: number) {
  const items = [...get().items];
  if (to < 0 || to >= items.length || from === to) return;
  items.splice(to, 0, ...items.splice(from, 1));
  set({ items, selected: to });
}

export const chosenAspect = (ratio: Ratio, items: Item[]) =>
  RATIOS[ratio] ?? originalAspect(items.map((item) => item.size));
