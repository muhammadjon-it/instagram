"use client";

import { cn } from "cn";
import { Heart, Pin } from "lucide-react";
import { splitCaption } from "@/features/posts/captionText";
import { formatCount } from "@/features/profile/format";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { formatAgo, formatDate } from "@/shared/i18n/dates";
import { useMe } from "@/features/auth/session";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/button";
import { SafeLink } from "@/shared/ui/SafeLink";
import {
  useLikeComment,
  useManageComment,
  useReplies,
  type Comment,
} from "./api";
import { CommentMenu } from "./CommentMenu";
import { openReplies, useOpenReplies } from "./repliesStore";
import { RowsSkeleton } from "./RowsSkeleton";

type Props = {
  comment: Comment;
  isPostAuthor: boolean;
  onReply: (comment: Comment) => void;
  onNavigate?: () => void;
};

export function CommentItem(props: Props) {
  const t = useT();
  const { locale } = useLocale();
  const { timeZone } = useMe();
  const { comment, isPostAuthor, onReply, onNavigate } = props;
  const { author, likeCount, liked, pending, pinned } = comment;
  const like = useLikeComment(comment);
  const manage = useManageComment(comment);
  const date = new Date(comment.createdAt);
  const small = "min-h-8 font-semibold text-muted";
  return (
    <li data-comment={comment.id}>
      <div className="flex gap-3 px-4 py-2 text-sm">
        <SafeLink
          href={`/${author.username}`}
          onNavigate={onNavigate}
          tabIndex={-1}
          aria-hidden="true"
          className="h-fit"
        >
          <Avatar
            name={author.username}
            mediaId={author.avatarMediaId}
            className="size-8 text-sm"
          />
        </SafeLink>
        <div className="min-w-0 flex-1">
          {pinned && (
            <p className="flex items-center gap-1 text-xs text-muted">
              <Pin aria-hidden="true" className="size-3" />
              {t.interactions.pinned}
            </p>
          )}
          {pending && (
            <p className="text-xs text-muted">{t.interactions.pending}</p>
          )}
          {comment.hidden && (
            <p className="text-xs text-muted">{t.interactions.hiddenWord}</p>
          )}
          <p className="break-words whitespace-pre-line">
            <SafeLink
              href={`/${author.username}`}
              onNavigate={onNavigate}
              className="font-semibold"
            >
              {author.username}
            </SafeLink>{" "}
            {splitCaption(comment.body).map((part, i) =>
              part.href ? (
                <SafeLink
                  key={i}
                  href={part.href}
                  onNavigate={onNavigate}
                  className="text-link"
                >
                  {part.text}
                </SafeLink>
              ) : (
                part.text
              ),
            )}
          </p>
          {comment.sticker && (
            <img
              src={`/stickers/${comment.sticker}.svg`}
              alt={t.options.sticker(comment.sticker)}
              className="my-1 size-16"
            />
          )}
          <div className="flex flex-wrap items-center gap-x-4 text-xs">
            <time
              dateTime={comment.createdAt}
              title={formatDate(date, locale, timeZone)}
              className="text-muted"
            >
              {formatAgo(date, locale, undefined, timeZone)}
              {comment.edited && ` · ${t.postTools.edited}`}
            </time>
            {likeCount > 0 && (
              <span className="text-muted">
                {t.profile.likes(likeCount, formatCount(likeCount, locale))}
              </span>
            )}
            <button
              type="button"
              className={small}
              onClick={() => onReply(comment)}
            >
              {t.interactions.reply}
            </button>
            {pending && (
              <button
                type="button"
                disabled={manage.isPending}
                className="min-h-8 font-semibold text-link"
                onClick={() => manage.mutate({ approved: true })}
              >
                {t.interactions.approve}
              </button>
            )}
          </div>
        </div>
        <CommentMenu comment={comment} isPostAuthor={isPostAuthor} />
        <Button
          variant="ghost"
          size="icon"
          className="-ml-3"
          aria-label={t.interactions.likeComment(author.username)}
          aria-pressed={liked}
          onClick={like}
        >
          <Heart
            aria-hidden="true"
            className={cn("size-3", liked && "fill-badge text-badge")}
          />
        </Button>
      </div>
      {!comment.parentId && <Replies {...props} />}
    </li>
  );
}

function Replies(props: Props) {
  const t = useT();
  const { locale } = useLocale();
  const { id, replyCount, pendingReplyCount = 0 } = props.comment;
  const count = replyCount + pendingReplyCount;
  const open = useOpenReplies((state) => state[id] ?? false) && count > 0;
  const query = useReplies(props.comment, open);
  if (!count) return null;
  const replies = query.data?.pages.flatMap((page) => page.comments);
  return (
    <div className="pl-11">
      <button
        type="button"
        aria-expanded={open}
        className="min-h-8 px-4 text-xs font-semibold text-muted"
        onClick={() => openReplies(id, !open)}
      >
        {open
          ? t.interactions.hideReplies
          : t.interactions.showReplies(formatCount(count, locale))}
      </button>
      {open &&
        (replies ? (
          <ul>
            {replies.map((reply) => (
              <CommentItem key={reply.id} {...props} comment={reply} />
            ))}
          </ul>
        ) : query.error ? (
          <LoadError
            error={query.error}
            pending={query.isFetching}
            onRetry={() => query.refetch()}
          />
        ) : (
          <RowsSkeleton />
        ))}
      {open && <LoadMore query={query} />}
    </div>
  );
}
