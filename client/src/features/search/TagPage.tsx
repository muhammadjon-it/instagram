"use client";

import { Hash } from "lucide-react";
import { PostGrid } from "@/features/interactions/ProfileGrid";
import { formatCount } from "@/features/profile/format";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { Empty, GridSkeleton } from "@/features/profile/ProfileTabs";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { toItem, useTag } from "./useSearch";

// Саҳифаи ҳештег (R-059): ном, шумораи нашрҳои дастрас ва шабака.
export function TagPage({ tag }: { tag: string }) {
  const t = useT();
  const { locale } = useLocale();
  const query = useTag(tag);
  const count = query.data?.pages[0].postCount ?? 0;
  const posts = query.data?.pages.flatMap((page) => page.posts) ?? [];
  return (
    <div className="py-6">
      <div className="flex items-center gap-4 px-4 pb-6">
        <span className="flex size-16 shrink-0 items-center justify-center rounded-full border border-line md:size-20">
          <Hash className="size-8" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h1 className="text-xl font-bold break-words">#{tag}</h1>
          {query.data && (
            <p className="text-sm text-muted">
              {t.search.posts(count, formatCount(count, locale))}
            </p>
          )}
        </div>
      </div>
      {query.data ? (
        posts.length ? (
          <PostGrid items={posts.map(toItem)} />
        ) : (
          <Empty icon={Hash} title={t.search.tagEmpty} />
        )
      ) : query.error && query.error.status !== 400 ? (
        <LoadError
          error={query.error}
          pending={query.isFetching}
          onRetry={() => query.refetch()}
        />
      ) : query.error ? (
        <Empty icon={Hash} title={t.search.tagEmpty} />
      ) : (
        <div role="status" aria-label={t.posts.loading}>
          <GridSkeleton />
        </div>
      )}
      <LoadMore query={query} />
    </div>
  );
}
