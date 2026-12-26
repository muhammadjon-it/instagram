"use client";

import { cn } from "cn";
import { Heart, MessageCircle } from "lucide-react";
import { useState } from "react";
import { PromoteButton } from "@/features/ads/Promote";
import { useMe } from "@/features/auth/session";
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

const LIKE = [1, 1.2, 0.95, 1].map((scale) => ({
  transform: `scale(${scale})`,
}));

// onComments: шарҳҳо дар худи саҳифа ҳастанд, пас равзана лозим нест.
// beside: шумораҳо дар паҳлӯи иконкаҳо (лента), вагарна дар зери онҳо (равзанаи пост).
export function PostActions({
  post,
  onComments,
  beside = false,
}: {
  post: Post;
  onComments?: () => void;
  beside?: boolean;
}) {
  const t = useT();
  const { locale } = useLocale();
  const like = useLikePost(post);
  const me = useMe();
  const canPromote =
    post.authorId === me.id &&
    me.accountType === "BUSINESS" &&
    post.state === "PUBLISHED";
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
  const allComments = t.interactions.allComments(
    formatCount(commentCount ?? 0, locale),
  );
  return (
    <div className={cn("text-sm", beside ? "px-1 pt-1" : "px-4 md:px-1")}>
      {canPromote && (
        <div className="px-2 py-1">
          <PromoteButton item={post} className="w-full" />
        </div>
      )}
      <div
        className={cn(
          "flex items-center",
          beside
            ? "[&_button[data-action]]:size-10 [&_button[data-action]]:hover:bg-transparent [&_button[data-action]]:hover:opacity-50"
            : "-mx-2.5 pt-1",
        )}
      >
        <Button
          variant="ghost"
          size="icon"
          aria-label={t.interactions.like}
          aria-pressed={liked}
          data-action
          onClick={({ currentTarget }) => {
            like();
            if (
              !liked &&
              !matchMedia("(prefers-reduced-motion: reduce)").matches
            )
              currentTarget.querySelector("svg")?.animate(LIKE, 450);
          }}
        >
          <Heart
            aria-hidden="true"
            className={cn("size-6", liked && "fill-badge text-badge")}
          />
        </Button>
        {beside && likes && Boolean(likeCount) && (
          <Count label={likes} onClick={() => setDialog("likers")}>
            {formatCount(likeCount!, locale)}
          </Count>
        )}
        <Button
          variant="ghost"
          size="icon"
          data-action
          aria-label={t.interactions.comments}
          onClick={openComments}
        >
          <MessageCircle aria-hidden="true" className="size-6 -scale-x-100" />
        </Button>
        {beside && Boolean(commentCount) && (
          <Count label={allComments} onClick={openComments}>
            {formatCount(commentCount!, locale)}
          </Count>
        )}
        {post.canRepost && <RepostButton post={post} />}
        <Button
          variant="ghost"
          size="icon"
          data-action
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
      {!beside &&
        likes &&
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
      {!beside && !onComments && Boolean(commentCount) && (
        <button
          type="button"
          className="block py-1 text-muted"
          onClick={openComments}
        >
          {allComments}
        </button>
      )}
      {dialog === "share" && <ShareDialog post={post} onClose={close} />}
      {dialog === "likers" && <LikersDialog postId={post.id} onClose={close} />}
      {dialog === "comments" && <CommentsDialog post={post} onClose={close} />}
    </div>
  );
}

function Count({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      className="-ml-0.5 min-h-6 pr-[7px] font-semibold"
      onClick={onClick}
    >
      {children}
    </button>
  );
}
