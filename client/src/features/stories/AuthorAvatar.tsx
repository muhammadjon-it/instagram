"use client";

import type { Post } from "@/features/posts/api";
import { Avatar } from "@/shared/ui/Avatar";
import { SafeLink } from "@/shared/ui/SafeLink";
import { RingAvatar, useRingLabel } from "./StoryRing";
import { openViewer } from "./viewerStore";

// Аватари сари пост: бо ҳалқа тамошогарро мекушояд, бе он профилро (008-AC21).
export function AuthorAvatar({ author }: { author: Post["author"] }) {
  const label = useRingLabel();
  const { id, username, avatarMediaId, ring } = author;
  if (!ring)
    return (
      <SafeLink href={`/${username}`} tabIndex={-1} aria-hidden="true">
        <Avatar
          name={username}
          mediaId={avatarMediaId}
          className="size-8 text-sm"
        />
      </SafeLink>
    );
  return (
    <button
      type="button"
      aria-label={label(username, ring)}
      className="-m-1 flex items-center self-center rounded-full p-1"
      onClick={() => openViewer({ kind: "account", id })}
    >
      <RingAvatar
        name={username}
        mediaId={avatarMediaId}
        ring={ring}
        className="size-8 text-sm"
        width="p-[1.5px]"
      />
    </button>
  );
}
