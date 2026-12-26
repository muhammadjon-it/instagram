import { cn } from "cn";
import type { Grid, Media } from "./api";

type Props = {
  media: Pick<Media, "url" | "mimeType" | "poster">;
  alt?: string;
  grid?: Grid | null;
  className?: string;
};

// Акси хурд барои шабака ва корт: Cover-и Reel, акси пост ё кадри аввали видео.
export function Thumb({ media, alt = "", grid, className }: Props) {
  const style = grid ? { objectPosition: `${grid.x}% ${grid.y}%` } : undefined;
  const isVideo = media.mimeType.startsWith("video/");
  if (isVideo && !media.poster)
    return (
      <video
        src={`${media.url}#t=0.1`}
        muted
        playsInline
        preload="metadata"
        style={style}
        className={cn("object-cover", className)}
      />
    );
  return (
    <img
      src={media.poster ?? media.url}
      alt={alt}
      loading="lazy"
      style={style}
      className={cn("object-cover", className)}
    />
  );
}
