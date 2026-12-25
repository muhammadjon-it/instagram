"use client";

import { cn } from "cn";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, useState } from "react";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import type { Post } from "./api";
import { useSeen } from "./useSeen";
import { VideoPlayer } from "./VideoPlayer";

const arrow =
  "absolute top-1/2 -translate-y-1/2 bg-black/55 text-white hover:bg-black/75";

// Слайдҳо бо scroll-snap: ангушт худи браузер кор мекунад, тугма ва клавиатура ҳамон сатрро ҳаракат медиҳанд.
export function Carousel({ post }: { post: Post }) {
  const t = useT();
  const root = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [index, setIndex] = useState(0);
  const { media, author } = post;
  const count = media.length;
  // Пости як видео ҳар навозишро мешуморад, акс ва карусел ҳар намоишро (R-023).
  const onlyVideo = count === 1 && media[0].mimeType.startsWith("video/");
  useSeen(post, root, onlyVideo);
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
      className="relative"
      onKeyDown={(event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        go(index + (event.key === "ArrowRight" ? 1 : -1));
      }}
    >
      <div
        ref={track}
        className="flex snap-x snap-mandatory overflow-x-auto overflow-y-hidden bg-surface [scrollbar-width:none] motion-safe:scroll-smooth"
        style={{ aspectRatio: post.aspect ?? 1 }}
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
              className="h-full w-full shrink-0 snap-center snap-always"
            >
              {file.mimeType.startsWith("video/") ? (
                <VideoPlayer
                  id={file.id}
                  watched={onlyVideo ? post : undefined}
                  src={file.url}
                  label={`${t.profile.video}: ${t.posts.slide(i + 1, count)}`}
                  active={i === index}
                  near={Math.abs(i - index) <= 1}
                />
              ) : (
                <img
                  src={file.url}
                  alt={label}
                  loading={i ? "lazy" : undefined}
                  className={cn(
                    "size-full",
                    post.aspect ? "object-cover" : "object-contain",
                  )}
                />
              )}
            </div>
          );
        })}
      </div>
      {count > 1 && (
        <>
          {index > 0 && (
            <Button
              size="icon"
              variant="ghost"
              data-arrow
              aria-label={t.posts.previous}
              className={cn(arrow, "left-2")}
              onClick={() => go(index - 1)}
            >
              <ChevronLeft aria-hidden />
            </Button>
          )}
          {index < count - 1 && (
            <Button
              size="icon"
              variant="ghost"
              data-arrow
              aria-label={t.posts.next}
              className={cn(arrow, "right-2")}
              onClick={() => go(index + 1)}
            >
              <ChevronRight aria-hidden />
            </Button>
          )}
          <span
            role="status"
            aria-label={t.posts.slide(index + 1, count)}
            className="absolute top-3 right-3 rounded-full bg-black/60 px-2.5 py-1 text-xs text-white"
          >
            {index + 1}/{count}
          </span>
          <div
            aria-hidden="true"
            data-dots
            className="flex justify-center gap-1 pt-3"
          >
            {media.map((file, i) => (
              <span
                key={file.id}
                className={cn(
                  "size-1.5 rounded-full",
                  i === index ? "bg-primary" : "bg-line",
                )}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
