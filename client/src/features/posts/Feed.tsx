"use client";

import { useNextAds } from "@/features/ads/api";
import { FeedAd } from "@/features/ads/FeedAd";
import { cn } from "cn";
import { useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { useMe } from "@/features/auth/session";
import { FavoritesDialog } from "@/features/explore/Favorites";
import { QueryLink } from "@/features/explore/QueryLink";
import { SuggestionCards } from "@/features/explore/Suggestions";
import { useRefused } from "@/features/interactions/hiddenStore";
import { PostMenu } from "@/features/interactions/PostMenu";
import { PostNote, useTasteNote } from "@/features/interactions/PostNote";
import { HeaderFollow } from "@/features/profile/FollowButton";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { useReels } from "@/features/reels/store";
import { Home } from "@/features/shell/Home";
import {
  EndingStories,
  PendingStories,
  StoryBar,
} from "@/features/stories/StoryBar";
import { endSession, type ApiError } from "@/shared/api/client";
import { errorText } from "@/shared/i18n/errorText";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { showToast } from "@/shared/ui/toast";
import {
  reloadFeed,
  uniquePosts,
  useFeed,
  useHasNew,
  type Post,
  type Variant,
} from "./api";
import { askFeed, useAnchor, useFeedStore } from "./feedStore";
import { OwnPostMenu } from "./OwnPostMenu";
import { PendingPosts } from "./PendingPosts";
import { PostCard } from "./PostCard";
import { PostSkeleton } from "./PostSkeleton";

const VARIANTS: Variant[] = ["for-you", "following", "favorites"];
// Блоки ҳисобҳо баъди ҳамин қадар пост меояд (012-AC8).
const BEFORE_PEOPLE = 3;

export function Feed() {
  const t = useT();
  const param = useSearchParams().get("variant");
  const variant = VARIANTS.find((name) => name === param) ?? "for-you";
  return (
    <div className="md:pt-3">
      <h1 className="sr-only">{t.shell.home}</h1>
      <nav
        aria-label={t.explore.feeds}
        className="flex justify-center gap-6 max-md:border-b max-md:border-line"
      >
        {VARIANTS.map((name) => (
          <QueryLink
            key={name}
            href={name === "for-you" ? "/" : `/?variant=${name}`}
            active={name === variant}
            onAgain={askFeed}
            className={cn(
              "flex min-h-11 items-center border-b-2 text-sm font-semibold",
              name === variant
                ? "border-ink"
                : "border-transparent text-muted hover:text-ink",
            )}
          >
            {t.explore.variants[name]}
          </QueryLink>
        ))}
      </nav>
      <StoryBar />
      <div className="mx-auto w-full max-w-[470px]">
        <PendingStories />
        <PendingPosts />
        <Posts key={variant} variant={variant} />
      </div>
    </div>
  );
}

function Posts({ variant }: { variant: Variant }) {
  const t = useT();
  const client = useQueryClient();
  const query = useFeed(variant);
  const { data, error, isFetching, refetch, hasNextPage } = query;
  const refused = useRefused();
  const notes = useReels((state) => state.notes);
  const hasNew = useHasNew(variant, data?.pages[0].topCursor);
  const asked = useFeedStore((state) => state.asked);
  const seen = useRef(asked);
  const [choosing, setChoosing] = useState(false);
  useAnchor(`feed:${variant}`);

  const reload = useCallback(async () => {
    // Ҳанӯз чизе нест: боркунии оддӣ, ки хато ва Retry-и худро дорад.
    if (!data) return void refetch();
    try {
      client.invalidateQueries({ queryKey: ["stories"] });
      await reloadFeed(client, variant);
      window.scrollTo({ top: 0, behavior: "instant" });
    } catch (failure) {
      const error = failure as ApiError;
      if (error.code === "UNAUTHENTICATED") endSession();
      else showToast(errorText(t, error), "error");
    }
  }, [client, t, data, refetch, variant]);
  useEffect(() => {
    if (seen.current === asked) return;
    seen.current = asked;
    reload();
  }, [asked, reload]);

  // Нашри ба бойгонӣ рафта ва нашрҳои дигари ҳисоби «дигар тавсия накардан» дар рӯйхати кушода намемонанд.
  const posts =
    data &&
    uniquePosts(data.pages).filter(
      (post) =>
        post.state === "PUBLISHED" &&
        (!refused[post.authorId] ||
          post.author.followStatus === "ACCEPTED" ||
          notes[post.id] === "noSuggest"),
    );
  const next = useNextAds(variant === "for-you").data?.ads;
  const ads =
    variant === "for-you"
      ? next?.filter((ad) => !posts?.some((post) => post.id === ad.post.id))
      : undefined;
  const choose = () => setChoosing(true);
  return (
    <>
      {hasNew && (
        <div className="sticky top-16 z-20 flex h-0 justify-center md:top-4">
          <Button className="shadow-lg" onClick={reload}>
            {t.posts.new}
          </Button>
        </div>
      )}
      {variant === "favorites" && Boolean(posts?.length) && (
        <div className="flex justify-end px-4 md:px-1">
          <Button variant="ghost" className="text-link" onClick={choose}>
            {t.explore.favorites.manage}
          </Button>
        </div>
      )}
      {posts ? (
        posts.length ? (
          <>
            {posts.map((post, index) => (
              <Fragment key={post.id}>
                <FeedPost post={post} forYou={variant === "for-you"} />
                {index === Math.min(1, posts.length - 1) && <EndingStories />}
                {/* Як таблиғ дар 8 мавод, танҳо For You (R-232). */}
                {index % 8 === 3 && ads?.[(index - 3) / 8] && (
                  <FeedAd ad={ads[(index - 3) / 8]} />
                )}
                {variant === "for-you" &&
                  index === BEFORE_PEOPLE - 1 &&
                  posts.length > BEFORE_PEOPLE && <SuggestionCards />}
              </Fragment>
            ))}
            <LoadMore query={query} />
            {!hasNextPage && (
              <p className="py-10 text-center text-sm text-muted">
                {t.posts.end}
              </p>
            )}
          </>
        ) : (
          <Home variant={variant} onChoose={choose} />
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
      {choosing && <FavoritesDialog onClose={() => setChoosing(false)} />}
    </>
  );
}

// forYou: пости бегона дар For You тавсия аст ва инро зери ном мегӯяд. Дар ҷояш мемонад, ҳатто баъди обуна.
function FeedPost({ post, forYou }: { post: Post; forYou: boolean }) {
  const me = useMe();
  const { covers } = useTasteNote(post);
  const own = post.authorId === me.id;
  const [stranger] = useState(!own && post.author.followStatus !== "ACCEPTED");
  return (
    <>
      <PostNote post={post} />
      {!covers && (
        <PostCard
          post={post}
          short
          suggested={forYou && stranger && !post.repostedBy}
          follow={stranger && <HeaderFollow post={post} />}
          header={
            own ? <OwnPostMenu post={post} /> : <PostMenu post={post} inFeed />
          }
        />
      )}
    </>
  );
}
