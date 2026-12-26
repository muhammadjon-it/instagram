"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Film, X } from "lucide-react";
import { useState } from "react";
import { api } from "@/shared/api/client";
import { sendFile } from "@/shared/api/upload";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { showToast } from "@/shared/ui/toast";
import { resetCreate, useCreate, type Item } from "./createStore";
import { readFile } from "./files";

export type Draft = {
  id: string;
  kind: "POST" | "STORY";
  data: Record<string, unknown>;
  updatedAt: string;
  media: {
    id: string;
    mimeType: string;
    durationMs: number | null;
    url: string;
  }[];
};
export const DRAFTS = ["drafts"];
export const useDrafts = (kind: Draft["kind"]) =>
  useQuery({
    queryKey: DRAFTS,
    queryFn: () => api<{ drafts: Draft[] }>("/drafts"),
    select: ({ drafts }) => drafts.filter((draft) => draft.kind === kind),
  });

// Файли аслӣ боргузорӣ мешавад: буриш ва филтр ҳамчун интихоб мемонанд (D2).
export async function uploadOriginal(
  kind: string,
  file: File,
  mimeType: string,
  durationMs?: number,
) {
  const { id } = await api<{ id: string }>("/uploads/init", {
    method: "POST",
    headers: { "idempotency-key": crypto.randomUUID() },
    body: { kind, mimeType, byteSize: file.size, durationMs },
  });
  await sendFile(
    `/uploads/${id}/content`,
    file,
    () => {},
    new AbortController().signal,
  );
  await api(`/uploads/${id}/complete`, { method: "POST" });
  return id;
}

export const writeDraft = (
  id: string | null,
  kind: Draft["kind"],
  data: unknown,
  mediaIds: string[],
) =>
  api<Draft>(id ? `/drafts/${id}` : "/drafts", {
    method: id ? "PUT" : "POST",
    body: id ? { data, mediaIds } : { kind, data, mediaIds },
  });

export const deleteDraft = (id: string) =>
  api(`/drafts/${id}`, { method: "DELETE" });

export async function downloadDraftFile(media: Draft["media"][number]) {
  const response = await fetch(media.url);
  if (!response.ok) throw new Error("DRAFT_FILE");
  return new File([await response.blob()], media.id, { type: media.mimeType });
}

export async function savePostDraft() {
  const state = useCreate.getState();
  const items = [];
  const mediaIds: string[] = [];
  for (const item of state.items) {
    const mediaId =
      item.draftMediaId ??
      (await uploadOriginal(
        item.isVideo ? "post-video" : "post-image",
        item.file,
        item.mimeType,
        item.durationMs,
      ));
    mediaIds.push(mediaId);
    items.push({
      mediaId,
      key: item.key,
      name: item.file.name,
      crop: item.crop,
      look: item.look,
      // Акси муқова дар Draft намемонад, танҳо лаҳзаи кадр.
      cover: item.cover && "atMs" in item.cover ? item.cover : undefined,
      alt: item.alt,
    });
  }
  await writeDraft(
    state.draftId,
    "POST",
    {
      items,
      ratio: state.ratio,
      caption: state.caption,
      topics: state.topics,
      place: state.place,
      people: state.people,
      music: state.music,
      options: state.options,
    },
    mediaIds,
  );
}

async function openPostDraft(draft: Draft) {
  const data = draft.data as {
    items: (Pick<Item, "key" | "crop" | "look" | "cover" | "alt"> & {
      mediaId: string;
      name: string;
    })[];
  };
  const items: Item[] = [];
  for (const saved of data.items) {
    const media = draft.media.find((one) => one.id === saved.mediaId);
    if (!media) continue;
    const blob = await downloadDraftFile(media);
    const info = await readFile(
      new File([blob], saved.name, { type: media.mimeType }),
    );
    if ("code" in info) continue;
    items.push({
      ...info,
      key: saved.key,
      crop: saved.crop,
      look: saved.look,
      cover: saved.cover,
      alt: saved.alt,
      draftMediaId: media.id,
      uploadKey: crypto.randomUUID(),
      progress: 0,
      status: "waiting",
    });
  }
  if (!items.length) throw new Error("DRAFT_EMPTY");
  const { items: _, ...rest } = draft.data;
  useCreate.setState({ ...rest, items, selected: 0, draftId: draft.id });
}

export function DraftList() {
  const t = useT();
  const words = t.extras;
  const client = useQueryClient();
  const { data } = useDrafts("POST");
  const [busy, setBusy] = useState(false);
  if (!data?.length) return null;
  return (
    <section aria-label={words.drafts} className="w-full">
      <h3 className="pb-2 text-sm font-semibold">{words.drafts}</h3>
      <ul className="flex flex-wrap justify-center gap-2">
        {data.map((draft, index) => (
          <li key={draft.id} className="relative">
            <button
              type="button"
              disabled={busy}
              aria-label={words.openDraft(index + 1)}
              className="flex size-20 items-center justify-center overflow-hidden rounded-lg bg-surface disabled:opacity-50"
              onClick={async () => {
                setBusy(true);
                try {
                  await openPostDraft(draft);
                } catch {
                  showToast(words.draftFailed, "error");
                }
                setBusy(false);
              }}
            >
              {draft.media[0]?.mimeType.startsWith("image/") ? (
                <img
                  src={draft.media[0].url}
                  alt=""
                  className="size-full object-cover"
                />
              ) : (
                <Film className="size-6 text-muted" aria-hidden="true" />
              )}
            </button>
            <Button
              variant="secondary"
              size="icon"
              className="absolute -top-2 -right-2 size-7"
              aria-label={words.removeDraft(index + 1)}
              onClick={async () => {
                await deleteDraft(draft.id);
                if (useCreate.getState().draftId === draft.id) resetCreate();
                client.invalidateQueries({ queryKey: DRAFTS });
              }}
            >
              <X className="size-4" aria-hidden="true" />
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
