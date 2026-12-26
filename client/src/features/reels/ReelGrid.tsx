"use client";

import { postPath } from "@/features/posts/api";
import { Heart } from "lucide-react";
import type { ReactNode } from "react";
import type { Media } from "@/features/posts/api";
import { Thumb } from "@/features/posts/Thumb";
import { useT } from "@/shared/i18n/LocaleProvider";
import { SafeLink } from "@/shared/ui/SafeLink";
import { Skeleton } from "@/shared/ui/skeleton";

export const REEL_GRID = "grid grid-cols-3 gap-0.5 md:grid-cols-4";

// Шабакаи Reels: муқоваи амудии 9:16, пахш плеерро мекушояд.
export function ReelTile({
  id,
  username,
  media,
  likes,
  children,
  kind = "REEL",
}: {
  id: string;
  kind?: "POST" | "REEL";
  username: string;
  media?: Pick<Media, "url" | "mimeType" | "poster">;
  likes?: string | null;
  children?: ReactNode; // нишон ё тугма дар кунҷ
}) {
  const t = useT();
  return (
    <div className="group relative">
      <SafeLink
        href={postPath({ id, kind })}
        aria-label={t.reels.openReel(username)}
        className="block aspect-9/16 overflow-hidden bg-surface focus-visible:relative focus-visible:z-10"
      >
        {media && <Thumb media={media} className="size-full" />}
        {likes && (
          <span
            aria-hidden="true"
            className="absolute bottom-2 left-2 flex items-center gap-1 text-sm font-semibold text-white drop-shadow-md"
          >
            <Heart className="size-4 fill-white" />
            {likes}
          </span>
        )}
      </SafeLink>
      {children}
    </div>
  );
}

export const ReelGridSkeleton = () => (
  <div className={REEL_GRID} data-skeleton>
    {Array.from({ length: 8 }, (_, i) => (
      <Skeleton key={i} className="aspect-9/16 rounded-none" />
    ))}
  </div>
);
