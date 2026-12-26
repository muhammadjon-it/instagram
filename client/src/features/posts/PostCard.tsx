"use client";

import { cn } from "cn";
import { useState, type ReactNode } from "react";
import { useMe } from "@/features/auth/session";
import { DoubleTapLike } from "@/features/interactions/DoubleTapLike";
import { PostActions } from "@/features/interactions/PostActions";
import { RepostIcon } from "@/features/interactions/RepostIcon";
import { AuthorAvatar } from "@/features/stories/AuthorAvatar";
import { formatAgo, formatDate } from "@/shared/i18n/dates";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { SafeLink } from "@/shared/ui/SafeLink";
import { postPath, type Post } from "./api";
import { Caption } from "./Caption";
import { Carousel } from "./Carousel";
import { CoAuthors, CollabInvite } from "./options/Collab";
import { ScheduledNote } from "./options/Scheduled";
import { PostMeta } from "./PostMeta";
import { Verified } from "@/shared/ui/Verified";

const FRAME = "md:rounded-md md:border md:border-line";

// Обунае, ки постро бознашр кард, ва ёддошти ӯ (012-AC5).
function Reposted({ by }: { by: NonNullable<Post["repostedBy"]> }) {
  const t = useT();
  return (
    <div className="flex items-start gap-2 px-3.5 pb-2 text-xs text-muted">
      <RepostIcon className="size-4 shrink-0" />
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

// header: менюи се нуқта ё Follow-и саҳифаи пост. follow: тугмаи матнӣ дар паҳлӯи вақт.
// suggested: «Тавсияҳо барои шумо» зери ном. onComments: саҳифа шарҳҳои худро дорад.
// Андозаҳо: design/instagram-spec.md.
export function PostCard({
  post,
  short = false,
  suggested = false,
  follow,
  header,
  onComments,
}: {
  post: Post;
  short?: boolean;
  suggested?: boolean;
  follow?: ReactNode;
  header?: ReactNode;
  onComments?: () => void;
}) {
  const t = useT();
  const { locale } = useLocale();
  const { timeZone } = useMe();
  const { username } = post.author;
  // Матни худи слайд ба ҷойи тавсифи умумӣ (R-192).
  const [slide, setSlide] = useState(0);
  const slideText = post.media[slide]?.text;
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
      aria-label={t.posts.by(username)}
      className="pb-10"
    >
      {post.repostedBy && <Reposted by={post.repostedBy} />}
      <CollabInvite post={post} />
      {/* Сари видео аз болои ҳамин қуттӣ ҷой мегирад, на аз сатри бознашр. */}
      <div className="relative">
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
              !suggested && "flex h-8 items-center",
            )}
          >
            <p className="flex min-w-0 items-center gap-1 text-sm/[18px]">
              <SafeLink
                href={`/${username}`}
                className="truncate font-semibold hover:opacity-60"
              >
                {username}
              </SafeLink>
              <Verified on={post.author.verified} />
              <CoAuthors post={post} />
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
              {follow && (
                <>
                  {dot}
                  {follow}
                </>
              )}
            </p>
            {suggested && (
              <p className={cn("truncate text-xs/4", quiet)}>
                {t.explore.suggested}
              </p>
            )}
          </div>
          <div className="-my-1.5 flex h-11 shrink-0 items-center gap-1">
            {header}
          </div>
        </div>
        {!over && <PostMeta post={post} />}
        {post.state === "ARCHIVED" && (
          <p role="status" className="px-3 pb-2 text-sm text-muted">
            {t.interactions.archivedNote}
          </p>
        )}
        {post.state === "SCHEDULED" && <ScheduledNote post={post} />}
        {post.state === "PUBLISHED" ? (
          <DoubleTapLike post={post}>
            <Carousel post={post} frame={FRAME} onSlide={setSlide} />
          </DoubleTapLike>
        ) : post.state === "ARCHIVED" || post.state === "SCHEDULED" ? (
          <Carousel post={post} frame={FRAME} onSlide={setSlide} />
        ) : (
          <p role="status" className="bg-surface px-6 py-20 text-center">
            {post.state === "FAILED" ? t.posts.failed : t.posts.processing}
          </p>
        )}
      </div>
      {over && <PostMeta post={post} />}
      {post.state === "PUBLISHED" && (
        <PostActions post={post} onComments={onComments} beside />
      )}
      {(slideText || post.caption) && (
        <Caption
          username={username}
          text={slideText || post.caption!}
          short={short}
          translate={post.translatable && !slideText ? post.id : undefined}
        />
      )}
    </article>
  );
}
