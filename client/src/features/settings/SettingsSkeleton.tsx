"use client";

import { useT } from "@/shared/i18n/LocaleProvider";
import { Skeleton } from "@/shared/ui/skeleton";

// Рӯйхати бахшҳо дар ҷояш мемонад, танҳо мундариҷа иваз мешавад.
export function SettingsSkeleton() {
  const t = useT();
  return (
    <div
      role="status"
      aria-label={t.posts.loading}
      className="flex flex-col gap-4"
    >
      <Skeleton className="h-4 w-full max-w-80" />
      <Skeleton className="h-14 rounded-xl" />
      <Skeleton className="h-14 rounded-xl" />
      <Skeleton className="h-11 w-40 rounded-xl" />
    </div>
  );
}
