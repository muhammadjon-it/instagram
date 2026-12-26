"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Clapperboard, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { useFail } from "@/features/interactions/api";
import { Thumb } from "@/features/posts/Thumb";
import { ConfirmDialog } from "@/features/profile/ConfirmDialog";
import { api } from "@/shared/api/client";
import { errorText } from "@/shared/i18n/errorText";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { showToast } from "@/shared/ui/toast";
import { DRAFTS, useDrafts, type Reel } from "../api";
import { audioTitle } from "../audioTitle";
import { addClips, CLIP_ACCEPT } from "./clips";
import { chooseVideo, openReel, useReelCreate } from "./reelStore";

// Як видео роҳи оддӣ дорад, чанд файл, акс ё шаблон ба клипҳо мераванд (R-165, R-168).
export function chooseFiles(files: File[]) {
  const [first] = files;
  const plain =
    files.length === 1 &&
    !first.type.startsWith("image/") &&
    !useReelCreate.getState().template;
  return plain ? chooseVideo(first) : addClips(files);
}

export function PickStep() {
  const t = useT();
  const words = t.reels.create;
  const { reading, problem, error, remixOf, audio, template } = useReelCreate();
  const input = useRef<HTMLInputElement>(null);
  // Remix ва Use Audio барои видеои наванд, на барои сиёҳнависи пешина.
  const fresh = !remixOf && !audio && !template;
  const drafts = useDrafts(fresh).data?.reels ?? [];
  return (
    <div className="flex min-h-80 flex-col overflow-y-auto md:min-h-[366px]">
      <input
        ref={input}
        type="file"
        hidden
        multiple
        accept={CLIP_ACCEPT}
        aria-label={words.choose}
        onChange={(event) => {
          chooseFiles([...(event.target.files ?? [])]);
          event.target.value = "";
        }}
      />
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
        <Clapperboard className="size-18" strokeWidth={1} aria-hidden="true" />
        <p className="text-xl font-bold max-md:hidden">{words.drop}</p>
        <p className="text-sm text-muted">{words.hint}</p>
        {remixOf && (
          <p className="text-sm font-semibold">
            {t.reels.remixOf(remixOf.author.username)}
          </p>
        )}
        {template && (
          <p className="text-sm font-semibold">
            {t.reelExtras.template.from(
              template.username,
              template.slots.length,
            )}
          </p>
        )}
        {audio && (
          <p className="max-w-full truncate text-sm font-semibold">
            {audioTitle(t, audio)}
          </p>
        )}
        <Button
          size="profile"
          pending={reading}
          onClick={() => input.current?.click()}
        >
          {words.choose}
        </Button>
        {(problem || error) && (
          <p role="alert" className="text-sm break-words text-danger-ink">
            {problem
              ? words[problem.code](problem.name, problem.limit)
              : errorText(t, error!)}
          </p>
        )}
      </div>
      {fresh && drafts.length > 0 && <Drafts reels={drafts} />}
    </div>
  );
}

// Сиёҳнависҳо дар серверанд, пас дар ҳар браузер ҳамонҳоянд (010-AC24).
function Drafts({ reels }: { reels: Reel[] }) {
  const t = useT();
  const words = t.reels.create;
  const client = useQueryClient();
  const [removing, setRemoving] = useState<string | null>(null);
  const remove = useMutation({
    mutationFn: (id: string) => api(`/posts/${id}`, { method: "DELETE" }),
    onSuccess() {
      setRemoving(null);
      showToast(words.draftRemoved);
      return client.invalidateQueries({ queryKey: DRAFTS });
    },
    onError: useFail(),
  });
  return (
    <section className="border-t border-line p-4">
      <h3 className="pb-3 text-sm font-semibold">{words.drafts}</h3>
      <ul className="grid grid-cols-4 gap-2">
        {reels.map((reel, index) => (
          <li key={reel.id} className="relative">
            <button
              type="button"
              aria-label={words.openDraft(index + 1)}
              onClick={() => openReel(reel.id)}
              className="block aspect-9/16 w-full overflow-hidden rounded-lg bg-surface"
            >
              <Thumb media={reel.media[0]} className="size-full" />
            </button>
            <button
              type="button"
              aria-label={words.removeDraft(index + 1)}
              onClick={() => setRemoving(reel.id)}
              className="absolute top-1 right-1 flex size-8 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      {removing && (
        <ConfirmDialog
          title={words.removeDraftTitle}
          text={words.removeDraftHint}
          action={t.posts.remove}
          danger
          pending={remove.isPending}
          onClose={() => setRemoving(null)}
          onConfirm={() => remove.mutate(removing)}
        />
      )}
    </section>
  );
}
