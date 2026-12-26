"use client";

import { postPath, type Post } from "@/features/posts/api";
import { Thumb } from "@/features/posts/Thumb";
import { useT } from "@/shared/i18n/LocaleProvider";
import { SafeLink } from "@/shared/ui/SafeLink";

export const TILES = "grid grid-cols-3 gap-0.5 md:gap-1";

export function PostTile({ post }: { post: Post }) {
  const t = useT();
  const [cover] = post.media;
  return (
    <SafeLink
      href={postPath(post)}
      aria-label={t.interactions.openPost(post.author.username)}
      className="block aspect-3/4 overflow-hidden bg-surface"
    >
      {cover && <Thumb media={cover} grid={post.grid} className="size-full" />}
    </SafeLink>
  );
}
