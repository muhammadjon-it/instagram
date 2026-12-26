"use client";

import { cn } from "cn";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useMe } from "@/features/auth/session";
import { RepostBubble } from "@/features/interactions/RepostBubble";
import { formatDate } from "@/shared/i18n/dates";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import type { Post } from "./api";
import { PostTags } from "./PostTags";
import { useSeen } from "./useSeen";
import { VideoPlayer } from "./VideoPlayer";

// Ҷойи пахш 46×62, доираи намоён 30px, 9px аз канор.
const arrow =
  "group/arrow absolute top-1/2 h-[62px] w-[46px] -translate-y-1/2 rounded-none hover:bg-transparent [@media(hover:none)]:hidden";
const circle =
  "flex size-[30px] items-center justify-center rounded-full bg-white/80 text-[#0c1014] shadow transition-colors group-hover/arrow:bg-white [&_svg]:size-4";

// Слайдҳо бо scroll-snap: ангушт худи браузер кор мекунад, тугма ва клавиатура ҳамон сатрро ҳаракат медиҳанд.
// fill: тамоми баландии ҷойро мегирад (равзанаи пост), вагарна баландӣ аз таносуби пост меояд.
// frame: чорчӯбаи карточкаи лента.
export function Carousel({
  post,
  fill,
  frame,
  onSlide,
}: {
  post: Post;
  onSlide?: (index: number) => void; // матни слайд дар зери пост иваз мешавад
  fill?: boolean;
  frame?: string;
}) {
  const t = useT();
  const root = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [index, setIndex] = useState(0);
  const { locale } = useLocale();
  const { timeZone } = useMe();
  const { media, author } = post;
  // Бе тавсиф экранхон номи муаллиф ва санаи нашрро мехонад (018-AC10).
  const day = formatDate(
    new Date(post.publishedAt ?? post.createdAt),
    locale,
    timeZone,
  );
  const count = media.length;
  // Пости як видео ҳар навозишро мешуморад, акс ва карусел ҳар намоишро (R-023).
  const onlyVideo = count === 1 && media[0].mimeType.startsWith("video/");
  useSeen(post, root, onlyVideo);
  useEffect(() => onSlide?.(index), [index, onSlide]);
  const go = (next: number) => {
    if (next < 0 || next >= count || !track.current) return;
    // Тугмаи охирин нест ва слайди пештара ғайрифаъол мешавад: фокус ба худи карусел мегузарад.
    const focused = document.activeElement;
    const atEdge = next === 0 || next === count - 1;
    if (
      track.current.contains(focused) ||
      (atEdge && focused?.matches("[data-arrow]"))
    )
      root.current?.focus({ preventScroll: true });
    setIndex(next);
    track.current.scrollTo({ left: next * track.current.clientWidth });
  };
  return (
    <div
      ref={root}
      role="group"
      aria-label={t.posts.slides}
      tabIndex={count > 1 ? 0 : undefined}
      className={cn("relative", fill && "h-full")}
      onKeyDown={(event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        go(index + (event.key === "ArrowRight" ? 1 : -1));
      }}
    >
      <div
        ref={track}
        className={cn(
          "flex snap-x snap-mandatory overflow-x-auto overflow-y-hidden bg-surface [scrollbar-width:none] motion-safe:scroll-smooth",
          fill && "h-full",
          frame,
        )}
        style={fill ? undefined : { aspectRatio: post.aspect ?? 1 }}
        onScroll={({ currentTarget }) => {
          clearTimeout(settle.current);
          settle.current = setTimeout(() => {
            if (currentTarget.clientWidth)
              setIndex(
                Math.round(
                  currentTarget.scrollLeft / currentTarget.clientWidth,
                ),
              );
          }, 120);
        }}
      >
        {media.map((file, i) => {
          const label = t.posts.photo(author.username, i + 1, count);
          return (
            <div
              key={file.id}
              inert={i !== index}
              className="relative h-full w-full shrink-0 snap-center snap-always"
            >
              <PostTags post={post} mediaId={file.id} />
              {file.mimeType.startsWith("video/") ? (
                <VideoPlayer
                  id={file.id}
                  watched={onlyVideo ? post : undefined}
                  src={file.url}
                  label={`${t.profile.video}: ${t.posts.slide(i + 1, count)}`}
                  silent={post.soundOff}
                  active={i === index}
                  near={Math.abs(i - index) <= 1}
                />
              ) : (
                <img
                  src={file.url}
                  alt={file.alt || `${label}, ${day}`}
                  loading={i ? "lazy" : undefined}
                  className={cn(
                    "size-full",
                    fill || post.aspect ? "object-cover" : "object-contain",
                  )}
                />
              )}
            </div>
          );
        })}
      </div>
      <RepostBubble
        post={post}
        className={cn(
          "absolute left-3 z-10",
          // Болои нуқтаҳои карусел ва тугмаи қайди одамон.
          post.people?.length
            ? count > 1 && !fill
              ? "bottom-17"
              : "bottom-12"
            : count > 1 && !fill
              ? "bottom-8"
              : "bottom-3",
        )}
      />
      {count > 1 && (
        <>
          {index > 0 && (
            <Button
              size="icon"
              variant="ghost"
              data-arrow
              aria-label={t.posts.previous}
              className={cn(arrow, "left-0")}
              onClick={() => go(index - 1)}
            >
              <span className={circle}>
                <ChevronLeft aria-hidden />
              </span>
            </Button>
          )}
          {index < count - 1 && (
            <Button
              size="icon"
              variant="ghost"
              data-arrow
              aria-label={t.posts.next}
              className={cn(arrow, "right-0")}
              onClick={() => go(index + 1)}
            >
              <span className={circle}>
                <ChevronRight aria-hidden />
              </span>
            </Button>
          )}
          <span
            role="status"
            aria-label={t.posts.slide(index + 1, count)}
            className="sr-only"
          >
            {index + 1}/{count}
          </span>
          <div
            aria-hidden="true"
            data-dots
            className="flex justify-center gap-1 pt-[15px]"
          >
            {media.map((file, i) => (
              <span
                key={file.id}
                className={cn(
                  "size-1.5 rounded-full",
                  i === index ? "bg-primary" : "bg-[#8e8e8e]",
                )}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
