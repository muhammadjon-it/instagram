"use client";

import { Repeat2 } from "lucide-react";
import type { ReactNode } from "react";
import { useMe } from "@/features/auth/session";
import { DoubleTapLike } from "@/features/interactions/DoubleTapLike";
import { PostActions } from "@/features/interactions/PostActions";
import { AuthorAvatar } from "@/features/stories/AuthorAvatar";
import { formatAgo, formatDate } from "@/shared/i18n/dates";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { SafeLink } from "@/shared/ui/SafeLink";
import { postPath, type Post } from "./api";
import { Caption } from "./Caption";
import { Carousel } from "./Carousel";

// Обунае, ки постро бознашр кард, ва ёддошти ӯ (012-AC5).
function Reposted({ by }: { by: NonNullable<Post["repostedBy"]> }) {
  const t = useT();
  return (
    <div className="flex items-start gap-2 px-4 pt-3 text-xs text-muted md:px-1">
      <Repeat2 className="size-4 shrink-0" aria-hidden="true" />
      <p className="min-w-0">
        <SafeLink
          href={`/${by.username}`}
          className="font-semibold break-words hover:underline"
        >
          {t.explore.repostedBy(by.username, by.count - 1)}
        </SafeLink>
        {by.note && (
          <span className="line-clamp-2 break-words text-ink">{by.note}</span>
        )}
      </p>
    </div>
  );
}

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
  const { username } = post.author;
  const date = new Date(post.publishedAt ?? post.createdAt);
  return (
    <article
      data-post={post.id}
      aria-label={t.posts.by(username)}
      className="border-b border-line pb-4"
    >
      {post.repostedBy && <Reposted by={post.repostedBy} />}
      <div className="flex items-center gap-3 px-4 py-2 md:px-1">
        <AuthorAvatar author={post.author} />
        {/* Дар экрани танг вақт ба сатри дуюм меравад, ном пурра мемонад. */}
        <p className="flex min-h-11 min-w-0 flex-1 flex-wrap content-center items-center gap-x-1.5 text-sm">
          <SafeLink
            href={`/${username}`}
            className="max-w-full truncate font-semibold"
          >
            {username}
          </SafeLink>
          <span className="flex shrink-0 gap-x-1.5 text-muted">
            <span aria-hidden="true">•</span>
            <SafeLink href={postPath(post)}>
              <time
                dateTime={date.toISOString()}
                title={formatDate(date, locale, timeZone)}
              >
                {formatAgo(date, locale, undefined, timeZone)}
              </time>
            </SafeLink>
          </span>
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
