"use client";

import { cn } from "cn";
import type { Media } from "@/features/posts/api";
import { useT } from "@/shared/i18n/LocaleProvider";
import type { Story } from "./api";

export const mediaOf = (story: Story) =>
  story.media ?? story.post?.media ?? null;

export const Cover = ({
  media,
  className,
}: {
  media: Media | null;
  className?: string;
}) => {
  const style = cn("size-full object-cover", className);
  if (!media) return <span className={cn("block bg-line", style)} />;
  return media.mimeType.startsWith("video/") ? (
    <video
      src={`${media.url}#t=0.1`}
      muted
      playsInline
      preload="metadata"
      className={style}
    />
  ) : (
    <img src={media.url} alt="" loading="lazy" className={style} />
  );
};

// Расмчаи Story дар Archive ва ҳангоми сохтани Highlight.
export function StoryThumb({ story }: { story: Story }) {
  const t = useT();
  const media = mediaOf(story);
  return (
    <span className="block aspect-9/16 overflow-hidden bg-surface">
      {media || story.kind === "MEDIA" ? (
        <Cover media={media} />
      ) : (
        <span className="flex size-full items-center justify-center p-2 text-center text-xs text-muted">
          {t.stories.viewer.postGone}
        </span>
      )}
    </span>
  );
}
