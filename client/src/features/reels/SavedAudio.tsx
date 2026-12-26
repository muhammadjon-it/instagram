"use client";

import { Music2, X } from "lucide-react";
import { RowsSkeleton } from "@/features/interactions/RowsSkeleton";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { Empty } from "@/features/profile/ProfileTabs";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { SafeLink } from "@/shared/ui/SafeLink";
import { useSaveAudio, useSavedAudio } from "./api";
import { AudioButton } from "./AudioButton";
import { audioTitle } from "./audioTitle";

// Saved → Садоҳо (010-AC17). Садои гумшуда ном надорад, вале хориҷ мешавад.
export function SavedAudio() {
  const t = useT();
  const words = t.reels.audio;
  const query = useSavedAudio();
  const save = useSaveAudio();
  const items = query.data?.pages.flatMap((page) => page.items);
  return (
    <div className="mx-auto w-full max-w-[600px] py-6">
      <h1 className="px-4 pb-4 text-xl font-bold">{words.savedTitle}</h1>
      {!items ? (
        query.error ? (
          <LoadError
            error={query.error}
            pending={query.isFetching}
            onRetry={() => query.refetch()}
          />
        ) : (
          <RowsSkeleton />
        )
      ) : items.length ? (
        <ul aria-label={words.savedTitle}>
          {items.map(({ id, audio }) => (
            <li key={id} className="flex min-h-18 items-center gap-3 px-4">
              {audio ? (
                <>
                  <AudioButton audio={audio} />
                  <SafeLink
                    href={`/audio/${id}`}
                    className="min-w-0 flex-1 py-2 text-sm"
                  >
                    <span className="block truncate font-semibold">
                      {audio.title ?? t.reels.originalAudio}
                    </span>
                    <span className="block truncate text-muted">
                      {audio.owner?.username}
                    </span>
                  </SafeLink>
                </>
              ) : (
                <>
                  <span className="flex size-11 items-center justify-center rounded-full bg-surface">
                    <Music2 className="size-5 text-muted" aria-hidden="true" />
                  </span>
                  <p className="min-w-0 flex-1 text-sm text-muted">
                    {words.unavailable}
                  </p>
                </>
              )}
              <Button
                variant="ghost"
                size="icon"
                disabled={save.isPending}
                aria-label={
                  audio ? words.remove(audioTitle(t, audio)) : words.removeLost
                }
                onClick={() => save.mutate({ id, saved: false })}
              >
                <X className="size-5" aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <Empty icon={Music2} title={words.savedEmpty}>
          {words.savedHint}
        </Empty>
      )}
      <LoadMore query={query} />
    </div>
  );
}
