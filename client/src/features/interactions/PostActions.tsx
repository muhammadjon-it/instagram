"use client";

import { cn } from "cn";
import { Heart, MessageCircle } from "lucide-react";
import { useState } from "react";
import type { Post } from "@/features/posts/api";
import { formatCount } from "@/features/profile/format";
import { MessagesIcon } from "@/features/shell/NavIcons";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { useLikePost } from "./api";
import { CommentsDialog } from "./Comments";
import { LikersDialog } from "./LikersDialog";
import { RepostButton } from "./RepostButton";
import { SaveButton } from "./SaveButton";
import { ShareDialog } from "./SharePost";

// onComments: шарҳҳо дар худи саҳифа ҳастанд, пас равзана лозим нест.
export function PostActions({
  post,
  onComments,
}: {
  post: Post;
  onComments?: () => void;
}) {
  const t = useT();
  const { locale } = useLocale();
  const like = useLikePost(post);
  const [dialog, setDialog] = useState<"likers" | "comments" | "share" | null>(
    null,
  );
  const close = () => setDialog(null);
  const openComments = onComments ?? (() => setDialog("comments"));
  const { likeCount, commentCount } = post;
  const { liked } = post.viewer;
  const likes =
    likeCount !== null &&
    t.profile.likes(likeCount, formatCount(likeCount, locale));
  return (
    <div className="px-4 text-sm md:px-1">
      <div className="-mx-2.5 flex items-center pt-1">
        <Button
          variant="ghost"
          size="icon"
          aria-label={t.interactions.like}
          aria-pressed={liked}
          onClick={like}
        >
          <Heart
            aria-hidden="true"
            className={cn("size-6", liked && "fill-badge text-badge")}
          />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t.interactions.comments}
          onClick={openComments}
        >
          <MessageCircle aria-hidden="true" className="size-6 -scale-x-100" />
        </Button>
        {post.canRepost && <RepostButton post={post} />}
        <Button
          variant="ghost"
          size="icon"
          aria-label={t.posts.share}
          onClick={() => setDialog("share")}
        >
          <MessagesIcon />
        </Button>
        {post.shareCount > 0 && (
          <span
            className="-ml-1.5 pr-1 font-semibold"
            aria-label={t.direct.share.count(
              formatCount(post.shareCount, locale),
            )}
            role="img"
          >
            {formatCount(post.shareCount, locale)}
          </span>
        )}
        <SaveButton post={post} />
      </div>
      {likes &&
        (likeCount ? (
          <button
            type="button"
            className="block py-1 font-semibold"
            onClick={() => setDialog("likers")}
          >
            {likes}
          </button>
        ) : (
          <p className="py-1 font-semibold">{likes}</p>
        ))}
      {!onComments && Boolean(commentCount) && (
        <button
          type="button"
          className="block py-1 text-muted"
          onClick={openComments}
        >
          {t.interactions.allComments(formatCount(commentCount!, locale))}
        </button>
      )}
      {dialog === "share" && <ShareDialog post={post} onClose={close} />}
      {dialog === "likers" && <LikersDialog postId={post.id} onClose={close} />}
      {dialog === "comments" && <CommentsDialog post={post} onClose={close} />}
    </div>
  );
}
