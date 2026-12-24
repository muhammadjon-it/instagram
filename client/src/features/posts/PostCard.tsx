"use client";

import type { ReactNode } from "react";
import { useMe } from "@/features/auth/session";
import { DoubleTapLike } from "@/features/interactions/DoubleTapLike";
import { PostActions } from "@/features/interactions/PostActions";
import { formatAgo, formatDate } from "@/shared/i18n/dates";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { SafeLink } from "@/shared/ui/SafeLink";
import type { Post } from "./api";
import { Caption } from "./Caption";
import { Carousel } from "./Carousel";

// header: Follow ё менюи се нуқта. onComments: саҳифа шарҳҳои худро дорад.
export function PostCard({
  post,
  short = false,
  header,
  onComments,
}: {
  post: Post;
  short?: boolean;
  header?: ReactNode;
  onComments?: () => void;
}) {
  const t = useT();
  const { locale } = useLocale();
  const { timeZone } = useMe();
  const { username, avatarMediaId } = post.author;
  const date = new Date(post.publishedAt ?? post.createdAt);
  return (
    <article
      data-post={post.id}
      aria-label={t.posts.by(username)}
      className="border-b border-line pb-4"
    >
      <div className="flex items-center gap-3 px-4 py-2 md:px-1">
        <SafeLink href={`/${username}`} tabIndex={-1} aria-hidden="true">
          <Avatar
            name={username}
            mediaId={avatarMediaId}
            className="size-8 text-sm"
          />
        </SafeLink>
        <p className="flex min-h-11 min-w-0 flex-1 items-center gap-1.5 text-sm">
          <SafeLink href={`/${username}`} className="truncate font-semibold">
            {username}
          </SafeLink>
          <span aria-hidden="true" className="text-muted">
            •
          </span>
          <SafeLink href={`/p/${post.id}`} className="shrink-0 text-muted">
            <time
              dateTime={date.toISOString()}
              title={formatDate(date, locale, timeZone)}
            >
              {formatAgo(date, locale, undefined, timeZone)}
            </time>
          </SafeLink>
        </p>
        {header}
      </div>
      {post.state === "ARCHIVED" && (
        <p role="status" className="px-4 pb-2 text-sm text-muted md:px-1">
          {t.interactions.archivedNote}
        </p>
      )}
      {post.state === "PUBLISHED" ? (
        <>
          <DoubleTapLike post={post}>
            <Carousel post={post} />
          </DoubleTapLike>
          <PostActions post={post} onComments={onComments} />
        </>
      ) : post.state === "ARCHIVED" ? (
        <Carousel post={post} />
      ) : (
        <p role="status" className="bg-surface px-6 py-20 text-center">
          {post.state === "FAILED" ? t.posts.failed : t.posts.processing}
        </p>
      )}
      {post.caption && (
        <Caption username={username} text={post.caption} short={short} />
      )}
    </article>
  );
}
