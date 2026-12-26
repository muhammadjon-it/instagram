"use client";

import { MapPin } from "lucide-react";
import { AudioButton } from "@/features/reels/AudioButton";
import { audioTitle } from "@/features/reels/audioTitle";
import { useT } from "@/shared/i18n/LocaleProvider";
import { SafeLink } from "@/shared/ui/SafeLink";
import type { Post } from "./api";

export const placePath = (name: string) =>
  `/places/${encodeURIComponent(name)}`;

// Ҷой ва мусиқии пост дар сари он (017-AC9, 017-AC12).
export function PostMeta({ post }: { post: Post }) {
  const t = useT();
  const { place, audio } = post;
  if (!place && !audio) return null;
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-3 px-3.5 pb-1.5 text-xs">
      {place && (
        <SafeLink
          href={placePath(place)}
          className="flex min-h-6 min-w-0 items-center gap-1 hover:opacity-60"
        >
          <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{place}</span>
        </SafeLink>
      )}
      {audio && (
        <span className="flex min-w-0 items-center gap-1">
          <AudioButton audio={audio} className="size-7" />
          <SafeLink
            href={`/audio/${audio.id}`}
            className="truncate hover:opacity-60"
          >
            {audioTitle(t, audio)}
          </SafeLink>
        </span>
      )}
    </div>
  );
}
