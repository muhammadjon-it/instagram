"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Copy, Heart, MessageCircle, Pin, Repeat2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Post } from "@/features/posts/api";
import { formatCount } from "@/features/profile/format";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { Empty, GridSkeleton } from "@/features/profile/ProfileTabs";
import type { ContentItem } from "@/features/profile/useProfile";
import { ReelsIcon } from "@/features/shell/NavIcons";
import { api } from "@/shared/api/client";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { startProgress } from "@/shared/ui/NavProgress";
import { PostDialog } from "./PostDialog";
import { PostTile } from "./PostTile";

export const PROFILE_GRID = "grid grid-cols-3 gap-0.5";

// Постҳои профил. Дар компютер пост болои шабака кушода мешавад, дар телефон саҳифаи худро дорад.
export function PostGrid({
  items,
  onOpen,
}: {
  items: ContentItem[];
  onOpen?: (id: string) => void;
}) {
  const router = useRouter();
  const [openId, setOpenId] = useState<string | null>(null);
  const open = (id: string) => {
    onOpen?.(id);
    if (matchMedia("(min-width: 48rem)").matches) return setOpenId(id);
    startProgress(`/p/${id}`);
    router.push(`/p/${id}`);
  };
  return (
    <>
      <ul className={PROFILE_GRID}>
        {items.map((item, index) => (
          <li key={item.id}>
            <Tile item={item} index={index + 1} onOpen={() => open(item.id)} />
          </li>
        ))}
      </ul>
      {openId && (
        <PostDialog
          id={openId}
          ids={items.map((item) => item.id)}
          onChange={setOpenId}
          onClose={() => setOpenId(null)}
        />
      )}
    </>
  );
}

export function Tile({
  item,
  index,
  onOpen,
}: {
  item: ContentItem;
  index: number;
  onOpen: () => void;
}) {
  const t = useT();
  const { locale } = useLocale();
  const [hover, setHover] = useState(false);
  const isPost = item.kind === "posts";
  // Рӯйхати профил шумораи шарҳро надорад: он танҳо зери муш аз худи пост пурсида мешавад.
  const { data: post } = useQuery({
    queryKey: ["post", item.id],
    queryFn: () => api<Post>(`/posts/${item.id}`),
    enabled: hover && isPost,
    staleTime: 0,
    gcTime: 0,
  });
  const [cover] = item.media;
  const isVideo = cover?.mimeType.startsWith("video/");
  const mark = "size-5 drop-shadow-md";
  const count = (value: number) => formatCount(value, locale);
  const show = () => setHover(true);
  const hide = () => setHover(false);
  return (
    <button
      type="button"
      onClick={onOpen}
      onPointerEnter={show}
      onPointerLeave={hide}
      onFocus={show}
      onBlur={hide}
      className="group relative block aspect-3/4 w-full overflow-hidden bg-surface focus-visible:z-10"
    >
      <span className="sr-only">{t.profile.openPost(index)}</span>
      {isVideo ? (
        <video
          src={`${cover.url}#t=0.1`}
          muted
          playsInline
          preload="metadata"
          className="size-full object-cover"
        />
      ) : (
        cover && (
          <img
            src={cover.url}
            alt={item.caption ?? ""}
            loading="lazy"
            className="size-full object-cover"
          />
        )
      )}
      <span className="absolute top-2 right-2 flex gap-1.5 text-white">
        {item.pinned && (
          <Pin
            className={`${mark} fill-white`}
            role="img"
            aria-label={t.profile.pinned}
          />
        )}
        {item.media.length > 1 ? (
          <Copy
            className={`${mark} fill-white`}
            role="img"
            aria-label={t.profile.carousel}
          />
        ) : (
          isVideo && (
            <span
              role="img"
              aria-label={t.profile.video}
              className="drop-shadow-md [&_svg]:size-5"
            >
              <ReelsIcon />
            </span>
          )
        )}
      </span>
      {isPost && (
        <span className="absolute inset-0 flex items-center justify-center gap-7 bg-black/60 font-bold text-white opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
          {post && typeof post.likeCount === "number" && (
            <span className="flex items-center gap-2">
              <Heart className="size-5 fill-white" aria-hidden="true" />
              <span aria-hidden="true">{count(post.likeCount)}</span>
              <span className="sr-only">
                {t.profile.likes(post.likeCount, count(post.likeCount))}
              </span>
            </span>
          )}
          {post && post.commentCount !== null && (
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
      )}
    </button>
  );
}

type RepostPage = {
  reposts: { post: Post; note: string | null }[];
  nextCursor: string | null;
};
const useReposts = (accountId: string) =>
  useInfiniteQuery({
    queryKey: ["reposts", accountId],
    queryFn: ({ pageParam }) =>
      api<RepostPage>(
        `/reposts?accountId=${accountId}${pageParam ? `&cursor=${pageParam}` : ""}`,
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    staleTime: 0,
  });

export function RepostGrid({ accountId }: { accountId: string }) {
  const t = useT();
  const query = useReposts(accountId);
  if (!query.data)
    return query.error ? (
      <LoadError
        error={query.error}
        pending={query.isFetching}
        onRetry={() => query.refetch()}
      />
    ) : (
      <GridSkeleton />
    );
  const reposts = query.data.pages.flatMap((page) => page.reposts);
  if (!reposts.length)
    return <Empty icon={Repeat2} title={t.profile.empty.reposts} />;
  return (
    <>
      <ul className={PROFILE_GRID}>
        {reposts.map(({ post, note }) => (
          <li key={post.id} className="relative">
            <PostTile post={post} />
            <p className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/60 p-2 text-xs text-white">
              <span className="block truncate font-semibold">
                @{post.author.username}
              </span>
              {note && <span className="line-clamp-2 break-words">{note}</span>}
            </p>
          </li>
        ))}
      </ul>
      <LoadMore query={query} />
    </>
  );
}
