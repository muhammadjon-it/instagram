"use client";

import { Archive } from "lucide-react";
import { useMe } from "@/features/auth/session";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { Empty } from "@/features/profile/ProfileTabs";
import { dayAndMonth, formatDateTime } from "@/shared/i18n/dates";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Skeleton } from "@/shared/ui/skeleton";
import { useStoryArchive } from "./api";
import { StoryThumb } from "./StoryThumb";
import { openViewer } from "./viewerStore";

// 3 сутун. Дар телефон фосила хурд аст, вагарна худи расмҳо хеле майда мешаванд.
const GRID = "grid grid-cols-3 gap-1 md:gap-7";

export const StoryGridSkeleton = () => (
  <div className={GRID}>
    {[1, 2, 3, 4, 5, 6].map((key) => (
      <Skeleton key={key} className="aspect-9/16 rounded-none" />
    ))}
  </div>
);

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
      <StoryGridSkeleton />
    );
  if (!stories.length)
    return (
      <Empty icon={Archive} title={t.stories.archive.empty}>
        {t.stories.archive.emptyHint}
      </Empty>
    );
  return (
    <>
      <ul className={GRID}>
        {stories.map((story) => {
          const date = new Date(story.createdAt);
          const { day, month } = dayAndMonth(date, locale, timeZone);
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
                <span className="absolute top-2 left-2 flex min-w-9 flex-col items-center rounded-lg bg-white px-1.5 py-1 leading-tight text-[#0c1014] shadow-sm md:top-3 md:left-3 md:min-w-11">
                  <span className="text-base font-bold md:text-lg">{day}</span>
                  <span className="text-[11px] md:text-xs">{month}</span>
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
