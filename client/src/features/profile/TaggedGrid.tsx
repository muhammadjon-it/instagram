"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { SquareUser } from "lucide-react";
import { PostGrid } from "@/features/interactions/ProfileGrid";
import type { Post } from "@/features/posts/api";
import { toItem } from "@/features/search/useSearch";
import { api, type ApiError } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { LoadError } from "./LoadError";
import { LoadMore } from "./LoadMore";
import { Empty, GridSkeleton } from "./ProfileTabs";

type Page = { posts: Post[]; nextCursor: string | null };

// Постҳое, ки дар онҳо ин ҳисоб қайд шудааст (017-AC7).
export function TaggedGrid({ accountId }: { accountId: string }) {
  const t = useT();
  const query = useInfiniteQuery({
    queryKey: ["tagged", accountId],
    queryFn: ({ pageParam }) =>
      api<Page>(
        `/profiles/${accountId}/tagged${pageParam ? `?cursor=${pageParam}` : ""}`,
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
  });
  if (!query.data)
    return query.error ? (
      <LoadError
        error={query.error as ApiError}
        pending={query.isFetching}
        onRetry={() => query.refetch()}
      />
    ) : (
      <GridSkeleton />
    );
  const posts = query.data.pages.flatMap((page) => page.posts);
  if (!posts.length)
    return <Empty icon={SquareUser} title={t.profile.empty.tagged} />;
  return (
    <>
      <PostGrid items={posts.map(toItem)} />
      <LoadMore query={query} />
    </>
  );
}
