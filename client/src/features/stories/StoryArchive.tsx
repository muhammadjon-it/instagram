"use client";

import { Archive } from "lucide-react";
import { TILES } from "@/features/interactions/PostTile";
import { useMe } from "@/features/auth/session";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { Empty, GridSkeleton } from "@/features/profile/ProfileTabs";
import { formatDate, formatDateTime } from "@/shared/i18n/dates";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { useStoryArchive } from "./api";
import { StoryThumb } from "./StoryThumb";
import { openViewer } from "./viewerStore";

// Stories-и анҷомёфта, танҳо барои соҳиб (008-AC40).
export function StoryArchive() {
  const t = useT();
  const { locale } = useLocale();
  const { timeZone } = useMe();
  const query = useStoryArchive();
  const stories = query.data?.pages.flatMap((page) => page.stories);
  if (!stories)
    return query.error ? (
      <LoadError
        error={query.error}
        pending={query.isFetching}
        onRetry={() => query.refetch()}
      />
    ) : (
      <GridSkeleton />
    );
  if (!stories.length)
    return (
      <Empty icon={Archive} title={t.stories.archive.empty}>
        {t.stories.archive.emptyHint}
      </Empty>
    );
  return (
    <>
      <ul className={TILES}>
        {stories.map((story) => {
          const date = new Date(story.createdAt);
          return (
            <li key={story.id}>
              <button
                type="button"
                aria-label={t.stories.archive.open(
                  formatDateTime(date, locale, timeZone),
                )}
                className="relative block w-full"
                // Рӯйхат аз нав ба кӯҳна аст, тамошо аз кӯҳна ба нав.
                onClick={() =>
                  openViewer({
                    kind: "archive",
                    stories: stories.toReversed(),
                    startId: story.id,
                  })
                }
              >
                <StoryThumb story={story} />
                <span className="absolute top-2 left-2 rounded-lg bg-white px-2 py-1 text-xs font-semibold text-[#0c1014]">
                  {formatDate(date, locale, timeZone)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <LoadMore query={query} />
    </>
  );
}
