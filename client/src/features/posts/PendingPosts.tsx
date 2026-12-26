"use client";

import { useQueryClient } from "@tanstack/react-query";
import { CircleAlert, LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { errorText } from "@/shared/i18n/errorText";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { SafeLink } from "@/shared/ui/SafeLink";
import { showToast } from "@/shared/ui/toast";
import {
  postPath,
  refreshOwnPosts,
  usePending,
  useRetryPost,
  type Post,
} from "./api";
import { DeletePost } from "./DeletePost";

// Дар ҳар саҳифа (CreateDialog): баъди нашр профил ва шабака бе reload нав мешаванд.
export function usePublishedRefresh() {
  const client = useQueryClient();
  const posts = usePending().data?.posts;
  const count = useRef(0);
  useEffect(() => {
    if (!posts) return;
    if (posts.length < count.current) refreshOwnPosts(client);
    count.current = posts.length;
  }, [posts, client]);
}

// Навори ҳолат: танҳо муаллиф онро мебинад, баъди нашр худаш нест мешавад.
export function PendingPosts() {
  const posts = usePending().data?.posts;
  return posts?.map((post) => <Pending key={post.id} post={post} />);
}

function Pending({ post }: { post: Post }) {
  const t = useT();
  const retry = useRetryPost(post.id);
  const [deleting, setDeleting] = useState(false);
  const failed = post.state === "FAILED";
  return (
    <div
      role="status"
      className="mx-4 my-3 flex flex-wrap items-center gap-3 rounded-xl bg-surface px-4 py-3 text-sm md:mx-0"
    >
      {failed ? (
        <CircleAlert className="size-5 text-danger-ink" aria-hidden />
      ) : (
        <LoaderCircle className="size-5 animate-spin" aria-hidden />
      )}
      <SafeLink href={postPath(post)} className="min-w-0 flex-1">
        {post.kind === "REEL"
          ? failed
            ? t.reels.failed
            : t.reels.processing
          : failed
            ? t.posts.failed
            : t.posts.processing}
      </SafeLink>
      {failed && (
        <>
          <Button
            pending={retry.isPending}
            onClick={() =>
              retry.mutate(undefined, {
                onError: (error) => showToast(errorText(t, error), "error"),
              })
            }
          >
            {t.common.retry}
          </Button>
          <Button variant="secondary" onClick={() => setDeleting(true)}>
            {t.posts.remove}
          </Button>
        </>
      )}
      {deleting && (
        <DeletePost id={post.id} onClose={() => setDeleting(false)} />
      )}
    </div>
  );
}
