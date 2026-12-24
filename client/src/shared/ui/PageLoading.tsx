"use client";

import { LoaderCircle } from "lucide-react";
import { useT } from "@/shared/i18n/LocaleProvider";

// Барои саҳифаҳое, ки Skeleton-и худро ҳанӯз надоранд.
export function PageLoading() {
  const t = useT();
  return (
    <div
      role="status"
      aria-label={t.posts.loading}
      className="flex min-h-[80dvh] items-center justify-center"
    >
      <LoaderCircle
        aria-hidden="true"
        className="size-8 animate-spin text-muted"
      />
    </div>
  );
}
