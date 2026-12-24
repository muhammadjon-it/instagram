import { create } from "zustand";
import { CENTRE, clampAspect, type Crop } from "./crop";
import { MAX_FILES, readFile, type FileInfo, type FileProblem } from "./files";

export type Item = FileInfo & {
  key: string;
  crop: Crop;
  uploadId?: string;
  progress: number;
  status: "waiting" | "sent" | "failed" | "rejected";
  error?: string; // messageKey
};
export type Ratio = "original" | "1:1" | "4:5" | "16:9";
export const RATIOS: Record<Ratio, number | null> = {
  original: null,
  "1:1": 1,
  "4:5": 0.8,
  "16:9": 16 / 9,
};
// edit → caption → uploading → creating → processing → published ё failed. interrupted: Retry лозим аст.
export type Phase =
  | "edit"
  | "caption"
  | "uploading"
  | "interrupted"
  | "creating"
  | "processing"
  | "published"
  | "failed";

const empty = () => ({
  open: false,
  phase: "edit" as Phase,
  items: [] as Item[],
  selected: 0,
  ratio: "original" as Ratio,
  caption: "",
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
  const results = await Promise.all(files.map(readFile));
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

// undefined: андозаи файли аввалро танҳо сервер медонад.
export function chosenAspect(ratio: Ratio, items: Item[]) {
  const size = items[0]?.size;
  return (
    RATIOS[ratio] ?? (size ? clampAspect(size.width / size.height) : undefined)
  );
}
