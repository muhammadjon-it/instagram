"use client";

import { GridSkeleton } from "@/features/profile/ProfileTabs";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Skeleton } from "@/shared/ui/skeleton";

// Захирашуда, маҷмӯа ва Бойгонӣ: сарлавҳа ва тӯри постҳо.
export function SavedSkeleton() {
  const t = useT();
  return (
    <div
      role="status"
      aria-label={t.posts.loading}
      className="mx-auto w-full max-w-[935px] py-6 md:px-5"
    >
      <Skeleton className="mx-4 mb-4 h-7 w-40 md:mx-0" />
      <GridSkeleton />
    </div>
  );
}
