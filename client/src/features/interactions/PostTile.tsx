"use client";

import type { Post } from "@/features/posts/api";
import { useT } from "@/shared/i18n/LocaleProvider";
import { SafeLink } from "@/shared/ui/SafeLink";

export const TILES = "grid grid-cols-3 gap-0.5 md:gap-1";

export function PostTile({ post }: { post: Post }) {
  const t = useT();
  const [cover] = post.media;
  return (
    <SafeLink
      href={`/p/${post.id}`}
      aria-label={t.interactions.openPost(post.author.username)}
      className="block aspect-3/4 overflow-hidden bg-surface"
    >
      {cover?.mimeType.startsWith("video/") ? (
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
            alt=""
            loading="lazy"
            className="size-full object-cover"
          />
        )
      )}
    </SafeLink>
  );
}
