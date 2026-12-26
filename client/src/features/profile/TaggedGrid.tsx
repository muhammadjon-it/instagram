"use client";

import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { SquareUser } from "lucide-react";
import { useFail } from "@/features/interactions/api";
import { PostTile } from "@/features/interactions/PostTile";
import { PostGrid } from "@/features/interactions/ProfileGrid";
import type { Post } from "@/features/posts/api";
import { toItem } from "@/features/search/useSearch";
import { api, type ApiError } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { LoadError } from "./LoadError";
import { LoadMore } from "./LoadMore";
import { Empty, GridSkeleton } from "./ProfileTabs";

type Page = { posts: Post[]; nextCursor: string | null };

// Постҳое, ки дар онҳо ин ҳисоб қайд шудааст (017-AC7).
const useTagged = (accountId: string, waiting: boolean, enabled = true) =>
  useInfiniteQuery({
    queryKey: ["tagged", accountId, waiting],
    queryFn: ({ pageParam }) =>
      api<Page>(
        `/profiles/${accountId}/tagged?${waiting ? "waiting=1&" : ""}${pageParam ? `cursor=${pageParam}` : ""}`,
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    enabled,
  });

// Иҷозат, гирифтани қайд ва илова ба тӯри худ (R-156).
export function useTagAction() {
  const client = useQueryClient();
  return useMutation<
    unknown,
    ApiError,
    { id: string; change: { approved?: boolean; onGrid?: boolean } | null }
  >({
    mutationFn: ({ id, change }) =>
      api(`/posts/${id}/people/me`, {
        method: change ? "PATCH" : "DELETE",
        ...(change && { body: change }),
      }),
    onSuccess: () => client.invalidateQueries(),
    onError: useFail(),
  });
}

function Waiting({ accountId }: { accountId: string }) {
  const words = useT().profileExtras;
  const query = useTagged(accountId, true);
  const action = useTagAction();
  const posts = query.data?.pages.flatMap((page) => page.posts) ?? [];
  if (!posts.length) return null;
  return (
    <section aria-label={words.waiting} className="p-3">
      <h2 className="pb-2 font-semibold">{words.waiting}</h2>
      <ul className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {posts.map((post) => (
          <li key={post.id} className="flex flex-col gap-1.5">
            <PostTile post={post} />
            <Button
              disabled={action.isPending}
              onClick={() =>
                action.mutate({ id: post.id, change: { approved: true } })
              }
            >
              {words.allow}
            </Button>
            <Button
              variant="secondary"
              disabled={action.isPending}
              onClick={() => action.mutate({ id: post.id, change: null })}
            >
              {words.untag}
            </Button>
          </li>
        ))}
      </ul>
      <LoadMore query={query} />
    </section>
  );
}

export function TaggedGrid({
  accountId,
  isOwner,
}: {
  accountId: string;
  isOwner: boolean;
}) {
  return (
    <>
      {isOwner && <Waiting accountId={accountId} />}
      <Approved accountId={accountId} />
    </>
  );
}

function Approved({ accountId }: { accountId: string }) {
  const t = useT();
  const query = useTagged(accountId, false);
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
