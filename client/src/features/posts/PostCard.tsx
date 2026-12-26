"use client";

import { cn } from "cn";
import type { ReactNode } from "react";
import { useMe } from "@/features/auth/session";
import { FollowText } from "@/features/explore/FollowText";
import { DoubleTapLike } from "@/features/interactions/DoubleTapLike";
import { PostActions } from "@/features/interactions/PostActions";
import { AuthorAvatar } from "@/features/stories/AuthorAvatar";
import { formatAgo, formatDate } from "@/shared/i18n/dates";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { SafeLink } from "@/shared/ui/SafeLink";
import { postPath, type Post } from "./api";
import { Caption } from "./Caption";
import { Carousel } from "./Carousel";

const FRAME = "md:rounded-md md:border md:border-line";

// header: Follow ё менюи се нуқта. onComments: саҳифа шарҳҳои худро дорад.
// Андозаҳо: design/instagram-spec.md.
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
  // Сари пости видео болои худи видео меистад.
  const over =
    post.state === "PUBLISHED" &&
    post.media[0]?.mimeType.startsWith("video/") === true;
  const quiet = over ? "text-white" : "text-muted";
  const dot = (
    <span aria-hidden="true" className={quiet}>
      •
    </span>
  );
  return (
    <article
      data-post={post.id}
      data-suggested={post.suggested}
      aria-label={t.posts.by(username)}
      className="relative pb-10"
    >
      <div
        className={cn(
          "flex gap-3 pr-0 pl-3.5",
          over
            ? "pointer-events-none absolute inset-x-0 top-0 z-10 h-[62px] bg-[linear-gradient(rgb(0_0_0/0.6)_0,rgb(0_0_0/0.3)_50%,transparent_100%)] pt-[9px] text-white *:pointer-events-auto md:rounded-t-md [&_button]:text-white [&>button]:hover:bg-white/20"
            : "min-h-[46px] pt-px",
        )}
      >
        {/* Ҳалқаи Story аз 32px берун мебарояд, то аватар ва ном дар ҳама постҳо дар як ҷо бошанд. */}
        <div className="flex size-8 shrink-0 items-center justify-center">
          <AuthorAvatar author={post.author} />
        </div>
        <div
          className={cn(
            "min-w-0 flex-1",
            !post.suggested && "flex h-8 items-center",
          )}
        >
          <p className="flex min-w-0 items-center gap-1 text-sm/[18px]">
            <SafeLink
              href={`/${username}`}
              className="truncate font-semibold hover:opacity-60"
            >
              {username}
            </SafeLink>
            {dot}
            <SafeLink
              href={postPath(post)}
              className={cn("shrink-0 hover:opacity-60", quiet)}
            >
              <time
                dateTime={date.toISOString()}
                title={formatDate(date, locale, timeZone)}
              >
                {formatAgo(date, locale, undefined, timeZone)}
              </time>
            </SafeLink>
            {post.suggested && (
              <>
                {dot}
                <FollowText
                  account={{
                    id: post.authorId,
                    followStatus: post.followStatus ?? null,
                  }}
                />
              </>
            )}
          </p>
          {post.suggested && (
            <p className={cn("truncate text-xs/4", quiet)}>
              {t.explore.suggested}
            </p>
          )}
        </div>
        <div className="-my-1.5 flex h-11 shrink-0 items-center gap-1">
          {header}
        </div>
      </div>
      {post.state === "ARCHIVED" && (
        <p role="status" className="px-3 pb-2 text-sm text-muted">
          {t.interactions.archivedNote}
        </p>
      )}
      {post.state === "PUBLISHED" ? (
        <>
          <DoubleTapLike post={post}>
            <Carousel post={post} frame={FRAME} />
          </DoubleTapLike>
          <PostActions post={post} onComments={onComments} beside />
        </>
      ) : post.state === "ARCHIVED" ? (
        <Carousel post={post} frame={FRAME} />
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
