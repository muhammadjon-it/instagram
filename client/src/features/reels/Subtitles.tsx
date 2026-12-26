"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileUp, Plus, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { useFail } from "@/features/interactions/api";
import { patchPost } from "@/features/interactions/patchPost";
import { api, type ApiError } from "@/shared/api/client";
import { errorText } from "@/shared/i18n/errorText";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { Input } from "@/shared/ui/input";
import { showToast } from "@/shared/ui/toast";
import type { Cue, Reel } from "./api";

const MAX_BYTES = 200_000;
const MAX_TEXT = 200;

export const useSubtitles = (id: string, enabled: boolean) =>
  useQuery({
    queryKey: ["subtitles", id],
    queryFn: () =>
      api<{ subtitles: Cue[] }>(`/reels/${id}/subtitles`).then(
        ({ subtitles }) => subtitles,
      ),
    enabled,
    staleTime: 60_000,
  });

const valid = (cue: Cue) =>
  Boolean(cue.text.trim()) && cue.startMs >= 0 && cue.endMs > cue.startMs;

// Навиштани дастӣ ё файли SRT ва VTT (022-AC5, AC6). Дар Create ва баъди нашр якхела.
export function SubtitlesDialog({
  value,
  pending = false,
  onSave,
  onClose,
}: {
  value: Cue[];
  pending?: boolean;
  onSave: (cues: Cue[]) => void;
  onClose: () => void;
}) {
  const t = useT();
  const words = t.reelExtras.subtitles;
  const [cues, setCues] = useState(value);
  const input = useRef<HTMLInputElement>(null);
  const read = useMutation<{ subtitles: Cue[] }, ApiError, File>({
    mutationFn: async (file) =>
      api("/reels/subtitles", {
        method: "POST",
        body: { text: await file.text() },
      }),
    onSuccess: ({ subtitles }) => setCues(subtitles),
  });
  const [large, setLarge] = useState(false);
  const line = (
    read.error?.fieldErrors?.subtitles as { line?: number } | undefined
  )?.line;
  const update = (index: number, patch: Partial<Cue>) =>
    setCues(cues.map((cue, i) => (i === index ? { ...cue, ...patch } : cue)));
  const time = (index: number, key: "startMs" | "endMs", label: string) => (
    <Input
      type="number"
      min={0}
      max={180}
      step={0.1}
      aria-label={label}
      className="w-24 px-2 text-sm"
      value={cues[index][key] / 1000}
      onChange={(event) =>
        update(index, { [key]: Math.round(Number(event.target.value) * 1000) })
      }
    />
  );
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={words.title} className="md:w-[520px]">
        <div className="flex min-h-0 flex-col gap-3 p-4">
          <p className="text-sm text-muted">{words.hint}</p>
          <input
            ref={input}
            type="file"
            hidden
            accept=".srt,.vtt,text/vtt,application/x-subrip"
            aria-label={words.file}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              setLarge(file.size > MAX_BYTES);
              if (file.size <= MAX_BYTES) read.mutate(file);
            }}
          />
          {(large || read.error) && (
            <p role="alert" className="text-sm text-danger-ink">
              {large
                ? words.large
                : line
                  ? words.line(line)
                  : errorText(t, read.error!)}
            </p>
          )}
          <ol className="flex min-h-0 flex-col gap-3 overflow-y-auto">
            {cues.map((cue, index) => (
              <li key={index} className="flex flex-wrap items-center gap-2">
                {time(index, "startMs", words.from(index + 1))}
                {time(index, "endMs", words.to(index + 1))}
                <Button
                  variant="ghost"
                  size="icon"
                  className="ml-auto"
                  aria-label={words.remove(index + 1)}
                  onClick={() => setCues(cues.filter((_, i) => i !== index))}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </Button>
                <Input
                  aria-label={words.text(index + 1)}
                  maxLength={MAX_TEXT}
                  value={cue.text}
                  onChange={(event) =>
                    update(index, { text: event.target.value })
                  }
                />
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                const startMs = cues.at(-1)?.endMs ?? 0;
                setCues([
                  ...cues,
                  { startMs, endMs: startMs + 2000, text: "" },
                ]);
              }}
            >
              <Plus className="size-4" aria-hidden="true" />
              {words.add}
            </Button>
            <Button
              variant="secondary"
              pending={read.isPending}
              onClick={() => input.current?.click()}
            >
              <FileUp className="size-4" aria-hidden="true" />
              {words.file}
            </Button>
          </div>
          <Button
            size="profile"
            pending={pending}
            disabled={!cues.every(valid)}
            onClick={() => onSave(cues)}
          >
            {t.posts.save}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Субтитри Reel-и нашршуда.
export function ReelSubtitlesDialog({
  reel,
  onClose,
}: {
  reel: Reel;
  onClose: () => void;
}) {
  const t = useT();
  const client = useQueryClient();
  const query = useSubtitles(reel.id, true);
  const save = useMutation({
    mutationFn: (subtitles: Cue[]) =>
      api<Reel>(`/reels/${reel.id}`, { method: "PATCH", body: { subtitles } }),
    onSuccess(saved) {
      patchPost(client, reel.id, () => saved);
      showToast(t.reels.settingSaved);
      onClose();
      return client.invalidateQueries({ queryKey: ["subtitles", reel.id] });
    },
    onError: useFail(),
  });
  if (!query.data) return null;
  return (
    <SubtitlesDialog
      value={query.data}
      pending={save.isPending}
      onSave={(cues) => save.mutate(cues)}
      onClose={onClose}
    />
  );
}

export function SubtitleLine({
  id,
  time,
  enabled,
}: {
  id: string;
  time: number;
  enabled: boolean;
}) {
  const cues = useSubtitles(id, enabled).data;
  const ms = time * 1000;
  const cue =
    enabled && cues?.find(({ startMs, endMs }) => ms >= startMs && ms < endMs);
  if (!cue) return null;
  return (
    <p
      data-subtitle
      className="pointer-events-none absolute inset-x-6 bottom-44 z-10 text-center text-base font-semibold whitespace-pre-line text-white"
    >
      <span className="rounded bg-black/70 box-decoration-clone px-2 py-1">
        {cue.text}
      </span>
    </p>
  );
}
