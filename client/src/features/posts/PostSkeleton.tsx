"use client";

import { useT } from "@/shared/i18n/LocaleProvider";
import { Skeleton } from "@/shared/ui/skeleton";

export function PostSkeleton() {
  const t = useT();
  return (
    <div role="status" aria-label={t.posts.loading} className="pb-6">
      <div className="flex items-center gap-3 px-4 py-3 md:px-1">
        <Skeleton className="size-8 rounded-full" />
        <Skeleton className="h-4 w-32" />
      </div>
      <Skeleton className="aspect-4/5 rounded-none" />
    </div>
  );
}

// Ҳамон ҷой ва бари лента ва саҳифаи пост: баъди боркунӣ чизе намеҷаҳад.
export const FeedSkeleton = () => (
  <div className="mx-auto w-full max-w-[470px] md:pt-6">
    <PostSkeleton />
  </div>
);
