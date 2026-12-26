"use client";

import { Bookmark, Music2 } from "lucide-react";
import { formatCount } from "@/features/profile/format";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { SafeLink } from "@/shared/ui/SafeLink";
import { Skeleton } from "@/shared/ui/skeleton";
import {
  useAudio,
  useAudioReels,
  useSaveAudio,
  type AudioPage as Page,
} from "./api";
import { AudioButton } from "./AudioButton";
import { openReelCreate } from "./create/reelStore";
import { REEL_GRID, ReelGridSkeleton, ReelTile } from "./ReelGrid";

// Садо, соҳибаш ва Reel-ҳое, ки онро истифода мебаранд (010-AC16, AC17).
export function AudioPage({ id }: { id: string }) {
  const t = useT();
  const words = t.reels.audio;
  const { data: audio, error, isFetching, refetch } = useAudio(id);
  if (error?.status === 403 || error?.status === 404)
    return (
      <div className="flex min-h-[70dvh] flex-col items-center justify-center gap-3 p-6 text-center">
        <h1 className="text-xl font-semibold">{words.unavailable}</h1>
        <p className="text-muted">{words.unavailableHint}</p>
        <Button asChild variant="secondary" size="profile" className="mt-4">
          <SafeLink href="/reels">{t.reels.toReels}</SafeLink>
        </Button>
      </div>
    );
  if (!audio)
    return error ? (
      <LoadError error={error} pending={isFetching} onRetry={() => refetch()} />
    ) : (
      <AudioSkeleton />
    );
  return (
    <div className="mx-auto w-full max-w-[935px] py-6 md:px-5">
      <Head audio={audio} />
      <Uses id={id} />
    </div>
  );
}

function Head({ audio }: { audio: Page }) {
  const t = useT();
  const words = t.reels.audio;
  const { locale } = useLocale();
  const save = useSaveAudio();
  const { id, title, owner, saved, reelCount } = audio;
  return (
    <div className="flex items-center gap-4 px-4 pb-6 md:gap-8 md:px-0">
      <div className="relative flex size-24 shrink-0 items-center justify-center rounded-2xl bg-surface md:size-36">
        <Music2
          className="absolute top-3 right-3 size-5 text-muted"
          aria-hidden="true"
        />
        <AudioButton audio={audio} className="size-14 bg-ink text-bg" />
      </div>
      <div className="min-w-0 flex-1">
        <h1 className="text-xl font-bold break-words">
          {title ?? t.reels.originalAudio}
        </h1>
        {owner && (
          <SafeLink
            href={`/${owner.username}`}
            className="block max-w-max truncate py-1 text-sm font-semibold"
          >
            {owner.username}
          </SafeLink>
        )}
        <p className="text-sm text-muted">
          {words.count(formatCount(reelCount, locale))}
        </p>
        <div className="flex flex-wrap gap-2 pt-3">
          <Button onClick={() => openReelCreate({ audio })}>{words.use}</Button>
          <Button
            variant="secondary"
            aria-pressed={saved}
            pending={save.isPending}
            onClick={() => save.mutate({ id, saved: !saved })}
          >
            <Bookmark
              className={`size-4 ${saved ? "fill-current" : ""}`}
              aria-hidden="true"
            />
            {words.save}
          </Button>
        </div>
      </div>
    </div>
  );
}

function Uses({ id }: { id: string }) {
  const t = useT();
  const query = useAudioReels(id, true);
  const reels = query.data?.pages.flatMap((page) => page.reels);
  if (!reels)
    return query.error ? (
      <LoadError
        error={query.error}
        pending={query.isFetching}
        onRetry={() => query.refetch()}
      />
    ) : (
      <ReelGridSkeleton />
    );
  if (!reels.length)
    return (
      <p role="status" className="px-6 py-16 text-center text-muted">
        {t.reels.audio.empty}
      </p>
    );
  return (
    <>
      <ul className={REEL_GRID} aria-label={t.reels.title}>
        {reels.map((reel) => (
          <li key={reel.id}>
            <ReelTile
              id={reel.id}
              kind={reel.kind}
              username={reel.author.username}
              media={reel.media[0]}
            />
          </li>
        ))}
      </ul>
      <LoadMore query={query} />
    </>
  );
}

export const AudioSkeleton = () => (
  <div className="mx-auto w-full max-w-[935px] py-6 md:px-5">
    <div className="flex items-center gap-4 px-4 pb-6 md:gap-8 md:px-0">
      <Skeleton className="size-24 rounded-2xl md:size-36" />
      <div className="flex flex-col gap-3">
        <Skeleton className="h-6 w-44" />
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-40" />
      </div>
    </div>
    <ReelGridSkeleton />
  </div>
);
