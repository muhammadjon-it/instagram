"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { HiddenNote } from "@/features/interactions/HiddenNote";
import { useHidden } from "@/features/interactions/hiddenStore";
import { PostMenu } from "@/features/interactions/PostMenu";
import { Home } from "@/features/shell/Home";
import { PendingStories, StoryBar } from "@/features/stories/StoryBar";
import { endSession, type ApiError } from "@/shared/api/client";
import { errorText } from "@/shared/i18n/errorText";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { showToast } from "@/shared/ui/toast";
import { feedPosts, reloadFeed, useFeed, useHasNew } from "./api";
import { restoreAnchor, saveAnchor, useFeedStore } from "./feedStore";
import { PendingPosts } from "./PendingPosts";
import { PostCard } from "./PostCard";
import { PostSkeleton } from "./PostSkeleton";

export function Feed() {
  const t = useT();
  const client = useQueryClient();
  const query = useFeed();
  const { data, error, isFetching, refetch, hasNextPage } = query;
  const posts = feedPosts(data);
  const hasNew = useHasNew(data?.pages[0].topCursor);
  const asked = useFeedStore((state) => state.asked);
  const seen = useRef(asked);
  const hidden = useHidden();

  const reload = useCallback(async () => {
    // Ҳанӯз чизе нест: боркунии оддӣ, ки хато ва Retry-и худро дорад.
    if (!data) return void refetch();
    try {
      client.invalidateQueries({ queryKey: ["stories"] });
      client.invalidateQueries({ queryKey: ["suggestions"] });
      await reloadFeed(client);
      window.scrollTo({ top: 0, behavior: "instant" });
    } catch (failure) {
      const error = failure as ApiError;
      if (error.code === "UNAUTHENTICATED") endSession();
      else showToast(errorText(t, error), "error");
    }
  }, [client, t, data, refetch]);
  useEffect(() => {
    if (seen.current === asked) return;
    seen.current = asked;
    reload();
  }, [asked, reload]);

  // Next.js саҳифаро ба боло мебарад: ҷой баъди он барқарор ва танҳо баъд аз нав сабт мешавад.
  // Layout effect: шунаванда пеш аз ҷаҳиши саҳифаи навбатӣ бардошта мешавад.
  useLayoutEffect(() => {
    const frame = requestAnimationFrame(() => {
      restoreAnchor();
      window.addEventListener("scroll", saveAnchor, { passive: true });
    });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", saveAnchor);
    };
  }, []);

  return (
    <div className="md:pt-4">
      <StoryBar />
      <div className="mx-auto w-full max-w-[470px]">
        <PendingStories />
        <PendingPosts />
        {hasNew && (
          <div className="sticky top-16 z-20 flex h-0 justify-center md:top-4">
            <Button className="shadow-lg" onClick={reload}>
              {t.posts.new}
            </Button>
          </div>
        )}
        {posts ? (
          posts.length ? (
            <>
              <h1 className="sr-only">{t.shell.home}</h1>
              {posts.map((post) =>
                hidden[post.id] ? (
                  <HiddenNote key={post.id} id={post.id} />
                ) : (
                  <PostCard
                    key={post.id}
                    post={post}
                    short
                    header={<PostMenu post={post} inFeed />}
                  />
                ),
              )}
              <LoadMore query={query} />
              {!hasNextPage && (
                <p className="py-10 text-center text-sm text-muted">
                  {t.posts.end}
                </p>
              )}
            </>
          ) : (
            <Home />
          )
        ) : error ? (
          <LoadError
            error={error}
            pending={isFetching}
            onRetry={() => refetch()}
          />
        ) : (
          <>
            <PostSkeleton />
            <PostSkeleton />
          </>
        )}
      </div>
    </div>
  );
}
