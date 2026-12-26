"use client";

import { useHidePost } from "@/features/interactions/api";
import { useHidden } from "@/features/interactions/hiddenStore";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { useNote, type Reel } from "./api";
import { useReels } from "./store";

// Hide, Not Interested ва Don't suggest видеоро мепӯшанд: он дигар намехонад.
export const useCovered = (id: string) => {
  const hidden = useHidden((state) => state[id]);
  const note = useReels((state) => state.notes[id]);
  return hidden || note === "notInterested" || note === "noSuggest";
};

// Ҷавоб ба амали тавсия бо «Баргардонидан» (010-AC15).
export function ReelNote({ reel }: { reel: Reel }) {
  const t = useT();
  const { id } = reel;
  const hidden = useHidden((state) => state[id]);
  const note = useReels((state) => state.notes[id]);
  const hide = useHidePost(id);
  const { preference, suggest } = useNote(reel);
  const name = hidden ? "hidden" : note;
  if (!name) return null;
  const undo = () => {
    if (hidden) hide.mutate(false);
    else if (note === "noSuggest") suggest.mutate(true);
    else preference.mutate(null);
  };
  return (
    <div
      className={
        name === "interested"
          ? "absolute inset-x-4 top-16 z-20 flex items-center justify-between gap-3 rounded-xl bg-black/70 py-2 pr-2 pl-4 text-sm text-white"
          : "absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-black/85 p-8 text-center text-white"
      }
    >
      <p role="status">{t.reels.noted[name]}</p>
      <Button
        variant="secondary"
        pending={hide.isPending || preference.isPending || suggest.isPending}
        onClick={undo}
      >
        {t.interactions.undo}
      </Button>
    </div>
  );
}
