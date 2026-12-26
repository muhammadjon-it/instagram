"use client";

import { cn } from "cn";
import { useEffect, useRef } from "react";
import type { Post } from "@/features/posts/api";
import { useNote } from "@/features/reels/api";
import { useReels } from "@/features/reels/store";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { useHidePost } from "./api";
import { useHidden } from "./hiddenStore";

// Ҷавоб ба Hide, Interested, Not Interested ва Don't suggest бо бекоркунӣ (R-069).
// covers: худи нашр намоён намемонад. Don't suggest нашри обунаро намепӯшад: он дар Following мемонад.
export function useTasteNote(post: Post) {
  const { id } = post;
  const hidden = useHidden((state) => state[id]);
  const note = useReels((state) => state.notes[id]);
  const hide = useHidePost(id);
  const { preference, suggest } = useNote(post);
  return {
    name: hidden ? ("hidden" as const) : note,
    covers:
      hidden ||
      note === "notInterested" ||
      (note === "noSuggest" && post.author.followStatus !== "ACCEPTED"),
    pending: hide.isPending || preference.isPending || suggest.isPending,
    undo() {
      if (hidden) hide.mutate(false);
      else if (note === "noSuggest") suggest.mutate(true);
      else preference.mutate(null);
    },
  };
}

// small: дар хонаи шабака.
export function PostNote({
  post,
  small = false,
}: {
  post: Post;
  small?: boolean;
}) {
  const t = useT();
  const { name, pending, undo } = useTasteNote(post);
  const button = useRef<HTMLButtonElement>(null);
  // Пост бо менюаш рафт ва фокус гум шуд: клавиатура аз «Баргардонидан» давом медиҳад.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (document.activeElement === document.body)
        button.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [name]);
  if (!name) return null;
  return (
    <div
      className={cn(
        "flex gap-3 text-sm",
        small
          ? "min-h-full flex-col items-center justify-center p-2 text-center text-xs"
          : "items-center justify-between border-b border-line px-4 py-6",
      )}
    >
      <p role="status">
        {name === "hidden" ? t.interactions.hidden : t.explore.noted[name]}
      </p>
      <Button ref={button} variant="secondary" pending={pending} onClick={undo}>
        {t.interactions.undo}
      </Button>
    </div>
  );
}
