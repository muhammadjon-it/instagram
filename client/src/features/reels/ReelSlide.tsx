"use client";

import { Volume2, VolumeX } from "lucide-react";
import type { RefObject } from "react";
import { usePlayer } from "@/features/posts/playerStore";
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
  onSound,
}: {
  reel: Reel;
  active: boolean;
  near: boolean;
  videoRef?: RefObject<HTMLVideoElement | null>;
  onComments: () => void;
  onSound: () => void;
}) {
  const t = useT();
  const muted = usePlayer((state) => state.muted);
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
        <div className="group/reel relative size-full overflow-hidden bg-black md:rounded-lg">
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
          <ReelNote reel={reel} />
        </div>
        <ReelDetails reel={reel} />
        {ready && active && (
          <button
            type="button"
            aria-label={muted ? t.posts.soundOn : t.posts.soundOff}
            onClick={onSound}
            className="absolute right-2 bottom-2 z-20 flex size-11 items-center justify-center text-white max-md:hidden"
          >
            <span className="flex size-7 items-center justify-center rounded-full bg-black/40 hover:bg-black/60">
              {muted ? (
                <VolumeX className="size-3.5" aria-hidden="true" />
              ) : (
                <Volume2 className="size-3.5" aria-hidden="true" />
              )}
            </span>
          </button>
        )}
        <div className="absolute right-1.5 bottom-28 z-20 md:right-auto md:bottom-0 md:left-full md:ml-5">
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
    className="flex h-dvh items-center justify-center [--reel:min(calc((100dvh-32px)*0.5625),calc(100%-144px))]"
  >
    <div className={BOX}>
      <div className="size-full animate-pulse bg-[#1c1e21] md:rounded-lg" />
    </div>
  </div>
);
