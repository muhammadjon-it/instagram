"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { MapPin } from "lucide-react";
import { PostGrid } from "@/features/interactions/ProfileGrid";
import type { Post } from "@/features/posts/api";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { Empty, GridSkeleton } from "@/features/profile/ProfileTabs";
import { api, type ApiError } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { toItem } from "./useSearch";

type Page = { posts: Post[]; nextCursor: string | null };

// Саҳифаи ҷой: танҳо постҳои ба бинанда дастрас (017-AC9).
export function PlacePage({ name }: { name: string }) {
  const t = useT();
  const query = useInfiniteQuery({
    queryKey: ["place", name],
    queryFn: ({ pageParam }) =>
      api<Page>(
        `/places/posts?name=${encodeURIComponent(name)}${pageParam ? `&cursor=${pageParam}` : ""}`,
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    staleTime: 0,
  });
  const posts = query.data?.pages.flatMap((page) => page.posts) ?? [];
  return (
    <div className="py-6">
      <div className="flex items-center gap-4 px-4 pb-6">
        <span className="flex size-16 shrink-0 items-center justify-center rounded-full border border-line md:size-20">
          <MapPin className="size-8" aria-hidden="true" />
        </span>
        <h1 className="min-w-0 text-xl font-bold break-words">{name}</h1>
      </div>
      {query.data ? (
        posts.length ? (
          <PostGrid items={posts.map(toItem)} />
        ) : (
          <Empty icon={MapPin} title={t.extras.nothing} />
        )
      ) : query.error ? (
        <LoadError
          error={query.error as ApiError}
          pending={query.isFetching}
          onRetry={() => query.refetch()}
        />
      ) : (
        <div role="status" aria-label={t.posts.loading}>
          <GridSkeleton />
        </div>
      )}
      <LoadMore query={query} />
    </div>
  );
}
