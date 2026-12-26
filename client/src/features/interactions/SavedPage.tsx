"use client";

import { Bookmark, Music2 } from "lucide-react";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { Empty, GridSkeleton } from "@/features/profile/ProfileTabs";
import { useT } from "@/shared/i18n/LocaleProvider";
import { SafeLink } from "@/shared/ui/SafeLink";
import { useRemoveSaved, useSaves } from "./api";
import { PostTile, TILES } from "./PostTile";

export function SavedPage() {
  const t = useT();
  return (
    <div className="mx-auto w-full max-w-[935px] px-0 py-6 md:px-5">
      <h1 className="px-4 text-xl font-bold md:px-0">
        {t.interactions.savedTitle}
      </h1>
      <SafeLink
        href="/saved/audio"
        className="mx-4 my-5 flex min-h-13 items-center gap-3 rounded-xl border border-line p-3 text-sm font-semibold hover:bg-surface md:mx-0"
      >
        <Music2 aria-hidden="true" className="size-6 shrink-0" />
        {t.reels.audio.savedTitle}
      </SafeLink>
      <SavedGrid />
    </div>
  );
}

// Дар профил (бахши Saved) низ истифода мешавад.
export function SavedGrid() {
  const t = useT();
  const query = useSaves();
  const remove = useRemoveSaved();
  if (!query.data)
    return query.error ? (
      <LoadError
        error={query.error}
        pending={query.isFetching}
        onRetry={() => query.refetch()}
      />
    ) : (
      <GridSkeleton />
    );
  const items = query.data.pages.flatMap((page) => page.items);
  if (!items.length)
    return (
      <Empty icon={Bookmark} title={t.interactions.savedEmpty}>
        {t.interactions.savedHint}
      </Empty>
    );
  return (
    <>
      <ul className={TILES} aria-label={t.interactions.savedTitle}>
        {items.map(({ postId, post }) => (
          <li key={postId}>
            {post ? (
              <PostTile post={post} />
            ) : (
              <div className="flex aspect-3/4 flex-col items-center justify-center gap-2 bg-surface p-2 text-center text-xs text-muted">
                <p>{t.interactions.lost}</p>
                <button
                  type="button"
                  disabled={remove.isPending}
                  className="min-h-8 font-semibold text-ink underline"
                  onClick={() => remove.mutate(postId)}
                >
                  {t.interactions.removeSaved}
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
      <LoadMore query={query} />
    </>
  );
}
