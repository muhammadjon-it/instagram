"use client";

import type { Post } from "@/features/posts/api";
import { formatCount } from "@/features/profile/format";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { useToggleRepost } from "./api";
import { RepostIcon } from "./RepostIcon";

// Як пахш бознашр мекунад, дуюм бекор. Фикр баъд аз ҳубобчаи болои акс навишта мешавад (RepostBubble.tsx).
export function RepostButton({ post }: { post: Post }) {
  const t = useT();
  const { locale } = useLocale();
  const { toggle, pending } = useToggleRepost(post);
  const { reposted } = post.viewer;
  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        data-action
        aria-label={t.interactions.repost}
        aria-pressed={reposted}
        disabled={pending}
        onClick={toggle}
      >
        <RepostIcon checked={reposted} />
      </Button>
      {post.repostCount > 0 && (
        <span data-reposts className="-ml-0.5 pr-[7px] font-semibold">
          {formatCount(post.repostCount, locale)}
        </span>
      )}
    </>
  );
}
