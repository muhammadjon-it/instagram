"use client";

import type { RefObject } from "react";
import { Thumb } from "@/features/posts/Thumb";
import { useT } from "@/shared/i18n/LocaleProvider";
import type { Reel } from "./api";
import { ReelActions } from "./ReelActions";
import { ReelDetails } from "./ReelDetails";
import { ReelNote, useCovered } from "./ReelNote";
import { ReelStatus } from "./ReelStatus";
import { ReelVideo } from "./ReelVideo";

export const SLIDE =
  "flex h-full w-full shrink-0 snap-start snap-always items-center justify-center";
// 488 × 868px дар экрани 900px (DESIGN-TZ), дар телефон тамоми экран.
export const BOX =
  "relative h-full w-full md:h-[calc(100dvh-32px)] md:w-(--reel)";

// near: худаш ё ҳамсоя. Танҳо онҳо <video> доранд, дигарон акси муқова (010-AC8).
export function ReelSlide({
  reel,
  active,
  near,
  videoRef,
  onComments,
}: {
  reel: Reel;
  active: boolean;
  near: boolean;
  videoRef?: RefObject<HTMLVideoElement | null>;
  onComments: () => void;
}) {
  const t = useT();
  const covered = useCovered(reel.id);
  const [media] = reel.media;
  const ready = ["PUBLISHED", "ARCHIVED", "SCHEDULED"].includes(reel.state);
  return (
    <article
      data-reel={reel.id}
      aria-label={t.reels.by(reel.author.username)}
      aria-current={active || undefined}
      inert={!active}
      className={SLIDE}
    >
      <div className={BOX}>
        <div className="relative size-full overflow-hidden bg-black md:rounded-lg">
          {!ready ? (
            <ReelStatus reel={reel} />
          ) : near ? (
            <ReelVideo
              reel={reel}
              active={active && !covered}
              ahead={!active}
              videoRef={active ? videoRef : undefined}
            />
          ) : (
            media.poster && <Thumb media={media} className="size-full" />
          )}
          {reel.state === "ARCHIVED" && (
            <p
              role="status"
              className="absolute inset-x-4 top-16 z-10 rounded-xl bg-black/70 px-4 py-2 text-center text-sm text-white"
            >
              {t.reels.archived}
            </p>
          )}
          <ReelDetails reel={reel} />
          <ReelNote reel={reel} />
        </div>
        <div className="absolute right-1.5 bottom-8 z-20 md:right-auto md:bottom-0 md:left-full md:ml-4">
          <ReelActions reel={reel} onComments={onComments} />
        </div>
      </div>
    </article>
  );
}

// Боркунӣ: ҳамон андоза, то саҳифа наҷунбад.
export const ReelSkeleton = () => (
  <div
    role="status"
    aria-label={useT().posts.loading}
    data-skeleton
    className="flex h-[calc(100dvh-50px)] items-center justify-center md:h-dvh [--reel:min(calc((100dvh-32px)*0.5625),calc(100%-144px))]"
  >
    <div className={BOX}>
      <div className="size-full animate-pulse bg-[#1c1e21] md:rounded-lg" />
    </div>
  </div>
);
