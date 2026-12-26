"use client";

import { cn } from "cn";
import { Copy, Heart, MessageCircle } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { PostDialog } from "@/features/interactions/PostDialog";
import { PostNote, useTasteNote } from "@/features/interactions/PostNote";
import { postPath, uniquePosts } from "@/features/posts/api";
import { useAnchor, useFeedStore } from "@/features/posts/feedStore";
import { Thumb } from "@/features/posts/Thumb";
import { formatCount } from "@/features/profile/format";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { ReelsIcon } from "@/features/shell/NavIcons";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { TOPICS, type Topic } from "@/shared/i18n/topics";
import { Button } from "@/shared/ui/button";
import { SafeLink } from "@/shared/ui/SafeLink";
import { Skeleton } from "@/shared/ui/skeleton";
import {
  FILTERS,
  pickFilter,
  useExplore,
  type ExplorePost,
  type Filter,
} from "./api";
import { QueryLink } from "./QueryLink";

const GROUP = 9;
const SMALLEST = 3;
const GRID = "grid grid-cols-3 gap-0.5 md:gap-1";
const isTopic = (filter: Filter): filter is Topic =>
  (TOPICS as readonly string[]).includes(filter);

// Шабакаи Explore (R-063). onSearch: тугмаи ҷустуҷӯ дар натиҷаи холӣ.
export function ExploreGrid({ onSearch }: { onSearch: () => void }) {
  const t = useT();
  const client = useQueryClient();
  const filter = pickFilter(useSearchParams().get("filter"));
  // Банди Explore дар худи Explore: рӯйхати нав.
  const asked = useFeedStore((state) => state.explored);
  const seen = useRef(asked);
  useEffect(() => {
    if (seen.current === asked) return;
    seen.current = asked;
    client.resetQueries({ queryKey: ["explore"] });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [asked, client]);
  return (
    <>
      <nav
        aria-label={t.explore.filters.title}
        className="flex gap-2 overflow-x-auto px-4 py-3 [scrollbar-width:none] md:flex-wrap md:justify-center"
      >
        {FILTERS.map((name) => (
          <QueryLink
            key={name}
            href={name === "for-you" ? "/explore" : `/explore?filter=${name}`}
            active={name === filter}
            className={cn(
              "flex h-8 shrink-0 items-center rounded-full px-4 text-sm font-semibold",
              name === filter ? "bg-ink text-bg" : "bg-secondary hover:bg-line",
            )}
          >
            {isTopic(name) ? t.topics[name] : t.explore.filters[name]}
          </QueryLink>
        ))}
      </nav>
      <Grid key={filter} filter={filter} onSearch={onSearch} />
    </>
  );
}

const chunk = <Item,>(items: Item[], size: number) =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size),
  );
// Нашри калон дар чап ё рости ду сатри аввали гурӯҳ меистад. Тартиби DOM ҳамон тартиби намоён аст,
// то клавиатура ва тирчаҳои равзана пайи ҳам раванд.
function arrange(posts: ExplorePost[], right: boolean) {
  const large =
    posts.length < SMALLEST ? undefined : posts.find((p) => p.large);
  const group = posts.map((post) => ({ post, large: post === large }));
  if (!large) return group;
  const [first, ...rest] = group.filter((item) => !item.large);
  const top = { post: large, large: true };
  return right ? [first, top, ...rest] : [top, first, ...rest];
}

function Grid({ filter, onSearch }: { filter: Filter; onSearch: () => void }) {
  const t = useT();
  const query = useExplore(filter);
  const { data, error, isFetching, refetch, hasNextPage, fetchNextPage } =
    query;
  const [openId, setOpenId] = useState<string | null>(null);
  useAnchor(`explore:${filter}`);
  if (!data)
    return error ? (
      <LoadError error={error} pending={isFetching} onRetry={() => refetch()} />
    ) : (
      <GridSkeleton />
    );
  const groups = chunk(uniquePosts(data.pages), GROUP).map((group, index) =>
    arrange(group, index % 2 === 1),
  );
  if (!groups.length)
    return (
      <div className="flex flex-col items-center gap-4 px-6 py-24 text-center">
        <p className="text-muted">{t.explore.empty}</p>
        <Button size="profile" variant="secondary" onClick={onSearch}>
          {t.explore.search}
        </Button>
      </div>
    );
  const ids = groups
    .flat()
    .filter(({ post }) => post.kind === "POST")
    .map(({ post }) => post.id);
  return (
    <section
      aria-label={t.explore.grid}
      className="flex flex-col gap-0.5 md:gap-1"
    >
      {groups.map((group, index) => (
        <ul key={group[0].post.id} className={GRID}>
          {group.map(({ post, large }) => (
            <li
              key={post.id}
              data-post={post.id}
              className={cn(
                "relative",
                large
                  ? `col-span-2 row-span-2 row-start-1 ${index % 2 ? "col-start-2" : "col-start-1"}`
                  : "aspect-3/4",
              )}
            >
              <Tile post={post} onOpen={() => setOpenId(post.id)} />
            </li>
          ))}
        </ul>
      ))}
      <LoadMore query={query} />
      {openId && (
        <PostDialog
          id={openId}
          ids={ids}
          onChange={(id) => {
            setOpenId(id);
            if (id === ids.at(-1) && hasNextPage) fetchNextPage();
          }}
          onClose={() => setOpenId(null)}
        />
      )}
    </section>
  );
}

function Tile({ post, onOpen }: { post: ExplorePost; onOpen: () => void }) {
  const t = useT();
  const { locale } = useLocale();
  const note = useTasteNote(post);
  if (note.covers)
    return (
      <div className="absolute inset-0 overflow-y-auto bg-surface">
        <PostNote post={post} small />
      </div>
    );
  const [cover] = post.media;
  const isVideo = cover?.mimeType.startsWith("video/");
  const mark = "drop-shadow-md [&_svg]:size-5";
  const count = (value: number) => formatCount(value, locale);
  return (
    <SafeLink
      href={postPath(post)}
      aria-label={t.interactions.openPost(post.author.username)}
      aria-describedby={`explore-${post.id}`}
      onClick={(event) => {
        // Дар компютер пост болои шабака кушода мешавад. Reel ҳамеша дар плеери худ (010-AC9).
        if (
          post.kind === "REEL" ||
          event.ctrlKey ||
          event.metaKey ||
          event.shiftKey ||
          !matchMedia("(min-width: 48rem)").matches
        )
          return;
        event.preventDefault();
        onOpen();
      }}
      className="group absolute inset-0 block overflow-hidden bg-surface focus-visible:z-10"
    >
      {/* Акси пешнамоиш ҳанӯз сохта нашудааст: худи видео бор намешавад (012-AC41). */}
      {cover && (cover.poster || !isVideo) && (
        <Thumb media={cover} className="size-full" />
      )}
      <span className="absolute top-2 right-2 text-white">
        {post.media.length > 1 ? (
          <Copy
            className="size-5 fill-white drop-shadow-md"
            role="img"
            aria-label={t.profile.carousel}
          />
        ) : post.kind === "REEL" ? (
          <span role="img" aria-label={t.shell.reel} className={mark}>
            <ReelsIcon />
          </span>
        ) : (
          isVideo && (
            <span role="img" aria-label={t.profile.video} className={mark}>
              <ReelsIcon />
            </span>
          )
        )}
      </span>
      <span
        id={`explore-${post.id}`}
        className="absolute inset-0 flex items-center justify-center gap-3 bg-black/60 font-bold text-white opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100 md:gap-7"
      >
        {post.likeCount !== null && (
          <span className="flex items-center gap-2">
            <Heart className="size-5 fill-white" aria-hidden="true" />
            <span aria-hidden="true">{count(post.likeCount)}</span>
            <span className="sr-only">
              {t.profile.likes(post.likeCount, count(post.likeCount))}
            </span>
          </span>
        )}
        {post.commentCount !== null && (
          <span className="flex items-center gap-2">
            <MessageCircle
              className="size-5 -scale-x-100 fill-white"
              aria-hidden="true"
            />
            <span aria-hidden="true">{count(post.commentCount)}</span>
            <span className="sr-only">
              {t.interactions.allComments(count(post.commentCount))}
            </span>
          </span>
        )}
      </span>
    </SafeLink>
  );
}

export function GridSkeleton() {
  const t = useT();
  return (
    <div
      role="status"
      aria-label={t.posts.loading}
      data-skeleton
      className={GRID}
    >
      <Skeleton className="col-span-2 row-span-2 rounded-none" />
      {Array.from({ length: GROUP - 1 }, (_, index) => (
        <Skeleton key={index} className="aspect-3/4 rounded-none" />
      ))}
    </div>
  );
}

// Ҳамон ҷойгиршавӣ, ки саҳифаи тайёр дорад.
export const ExploreSkeleton = () => (
  <div className="mx-auto w-full max-w-[935px] pt-4 md:pt-6">
    <div className="mx-auto max-w-[590px] px-4 md:px-0">
      <Skeleton className="h-10 rounded-full" />
    </div>
    <div className="flex h-14 items-center gap-2 overflow-hidden px-4 md:justify-center">
      {[1, 2, 3, 4, 5].map((pill) => (
        <Skeleton key={pill} className="h-8 w-24 shrink-0 rounded-full" />
      ))}
    </div>
    <GridSkeleton />
  </div>
);
