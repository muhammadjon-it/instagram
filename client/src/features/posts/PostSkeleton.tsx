"use client";

import { useT } from "@/shared/i18n/LocaleProvider";
import { BarSkeleton } from "@/features/stories/StoryBar";
import { Skeleton } from "@/shared/ui/skeleton";

export function PostSkeleton() {
  const t = useT();
  return (
    <div role="status" aria-label={t.posts.loading} className="pb-22">
      <div className="flex h-[46px] gap-3 px-3.5 pt-px">
        <Skeleton className="size-8 rounded-full" />
        <div className="flex flex-col gap-1.5 pt-1">
          <Skeleton className="h-3 w-32" />
          <Skeleton className="h-2.5 w-20" />
        </div>
      </div>
      <Skeleton className="aspect-4/5 rounded-none md:rounded-md" />
    </div>
  );
}

// Ҳамон ҷой ва бари лента ва саҳифаи пост: баъди боркунӣ чизе намеҷаҳад. bar: навори Stories, дар саҳифаи пост нест.
export const FeedSkeleton = ({ bar = true }: { bar?: boolean }) => (
  <div className={bar ? "md:pt-3" : "md:pt-6"}>
    {bar && <BarSkeleton />}
    <div className="mx-auto w-full max-w-[470px]">
      <PostSkeleton />
    </div>
  </div>
);
