import { cn } from "cn";
import type { Media } from "./api";

type Props = {
  media: Pick<Media, "url" | "mimeType" | "poster">;
  alt?: string;
  className?: string;
};

// Акси хурд барои шабака ва корт: Cover-и Reel, акси пост ё кадри аввали видео.
export function Thumb({ media, alt = "", className }: Props) {
  const isVideo = media.mimeType.startsWith("video/");
  if (isVideo && !media.poster)
    return (
      <video
        src={`${media.url}#t=0.1`}
        muted
        playsInline
        preload="metadata"
        className={cn("object-cover", className)}
      />
    );
  return (
    <img
      src={media.poster ?? media.url}
      alt={alt}
      loading="lazy"
      className={cn("object-cover", className)}
    />
  );
}
