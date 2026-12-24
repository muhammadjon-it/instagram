"use client";

import { useT } from "@/shared/i18n/LocaleProvider";
import { Skeleton } from "@/shared/ui/skeleton";

// Байни вуруд, сабти ном ва барқарорсозии парол.
export function AuthSkeleton() {
  const t = useT();
  return (
    <div
      role="status"
      aria-label={t.posts.loading}
      className="mx-auto flex min-h-dvh w-full max-w-132 flex-col justify-center gap-3 px-6"
    >
      <Skeleton className="mx-auto mb-7 size-16 rounded-2xl" />
      <Skeleton className="h-14 rounded-field" />
      <Skeleton className="h-14 rounded-field" />
      <Skeleton className="h-11 rounded-full" />
    </div>
  );
}
