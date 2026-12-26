"use client";

import { cn } from "cn";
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

const FRAME = "md:rounded-md md:border md:border-line";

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
  return (
    <article
      data-post={post.id}
      aria-label={t.posts.by(username)}
      className="pb-10"
    >
      {post.repostedBy && <Reposted by={post.repostedBy} />}
      <div className="relative">
        <div
          className={cn(
            "flex gap-3 pr-0 pl-3.5",
            over
              ? "pointer-events-none absolute inset-x-0 top-0 z-10 h-[62px] bg-[linear-gradient(rgb(0_0_0/0.6)_0,rgb(0_0_0/0.3)_50%,transparent_100%)] pt-[9px] text-white *:pointer-events-auto md:rounded-t-md"
              : "min-h-[46px] pt-px",
          )}
        >
          {/* Ҳалқаи Story аз 32px берун мебарояд, то аватар ва ном дар ҳама постҳо дар як ҷо бошанд. */}
          <div className="flex size-8 shrink-0 items-center justify-center">
            <AuthorAvatar author={post.author} />
          </div>
          {/* Дар экрани танг вақт ба сатри дуюм меравад, ном пурра мемонад. */}
          <p className="flex min-h-8 min-w-0 flex-1 flex-wrap content-center items-center gap-x-1 self-start text-sm/[18px]">
            <SafeLink
              href={`/${username}`}
              className="max-w-full truncate font-semibold hover:opacity-60"
            >
              {username}
            </SafeLink>
            <span className={cn("flex shrink-0 gap-x-1", quiet)}>
              <span aria-hidden="true">•</span>
              <SafeLink href={postPath(post)} className="hover:opacity-60">
                <time
                  dateTime={date.toISOString()}
                  title={formatDate(date, locale, timeZone)}
                >
                  {formatAgo(date, locale, undefined, timeZone)}
                </time>
              </SafeLink>
            </span>
          </p>
          <div
            className={cn(
              "-my-1.5 flex h-11 shrink-0 items-center gap-1",
              over && "[&_button]:text-white [&_button]:hover:bg-white/20",
            )}
          >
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
      </div>
    </article>
  );
}
