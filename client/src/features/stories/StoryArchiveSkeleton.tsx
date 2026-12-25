"use client";

import { useT } from "@/shared/i18n/LocaleProvider";
import { Skeleton } from "@/shared/ui/skeleton";
import { StoryGridSkeleton } from "./StoryArchive";

export function StoryArchiveSkeleton() {
  const t = useT();
  return (
    <div
      role="status"
      aria-label={t.posts.loading}
      className="mx-auto w-full max-w-[935px] py-4 md:px-5 md:py-6"
    >
      <Skeleton className="mx-4 mb-4 h-7 w-40 md:mx-0" />
      <Skeleton className="mx-4 mb-11 h-10 w-56 md:mx-0" />
      <StoryGridSkeleton />
    </div>
  );
}
