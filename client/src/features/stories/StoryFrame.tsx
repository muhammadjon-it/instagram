"use client";

import { cn } from "cn";
import type { ReactNode, Ref } from "react";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import type { StoryPost } from "./api";

// Чорчӯбаи 9:16, якхела дар сохтан ва тамошо (008-AC2). Андозаҳои дохилӣ бо cqw-анд: ҳиссаи паҳнои он.
export const StoryFrame = ({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) => (
  <div
    data-frame
    className={cn(
      "@container-size relative aspect-9/16 overflow-hidden bg-[linear-gradient(160deg,#3a4150,#14171c)] text-white",
      className,
    )}
  >
    {children}
  </div>
);

// Ҷойи элементҳо: зери сарлавҳа ва болои тугмаҳои поёнӣ.
export const ElementArea = ({
  ref,
  children,
}: {
  ref?: Ref<HTMLDivElement>;
  children: ReactNode;
}) => (
  <div
    ref={ref}
    className="pointer-events-none absolute inset-x-[4cqw] top-[22cqw] bottom-[18cqw] z-20 *:pointer-events-auto"
  >
    {children}
  </div>
);
// 0 — канори чап ё боло, 1 — рост ё поён: элемент ҳеҷ гоҳ аз чорчӯба намебарояд.
export const placeOf = ({ x, y }: { x: number; y: number }) => ({
  left: `${x * 100}%`,
  top: `${y * 100}%`,
  transform: `translate(${-x * 100}%, ${-y * 100}%)`,
});

// Корти пост. post null: пост дастнорас аст.
export function PostCardInStory({
  post,
  onReady,
  onFail,
}: {
  post: StoryPost | null;
  onReady?: () => void;
  onFail?: () => void;
}) {
  const t = useT();
  if (!post)
    return (
      <p className="rounded-[4cqw] bg-white/15 px-[8cqw] py-[14cqw] text-center text-[4.5cqw]">
        {t.stories.viewer.postGone}
      </p>
    );
  const { author, media, caption } = post;
  const style = "max-h-[95cqw] w-full bg-black/10 object-cover";
  return (
    <span className="block w-[78cqw] overflow-hidden rounded-[4cqw] bg-white text-left text-[#0c1014]">
      <span className="flex items-center gap-[2cqw] p-[3cqw] text-[4cqw] font-semibold">
        <Avatar
          name={author.username}
          mediaId={author.avatarMediaId}
          className="size-[8cqw] text-[4cqw]"
        />
        <span className="truncate">{author.username}</span>
      </span>
      {media?.mimeType.startsWith("video/") ? (
        <video
          src={`${media.url}#t=0.1`}
          muted
          playsInline
          preload="metadata"
          className={style}
          onLoadedData={onReady}
          onError={onFail}
        />
      ) : (
        media && (
          <img
            src={media.url}
            alt=""
            draggable={false}
            className={style}
            onLoad={onReady}
            onError={onFail}
          />
        )
      )}
      {caption && (
        <span className="line-clamp-2 p-[3cqw] text-[3.6cqw] break-words">
          {caption}
        </span>
      )}
    </span>
  );
}
