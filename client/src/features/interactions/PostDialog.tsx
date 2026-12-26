"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, useState, type CSSProperties } from "react";
import { useMe } from "@/features/auth/session";
import { usePost, type Post } from "@/features/posts/api";
import { Caption } from "@/features/posts/Caption";
import { Carousel } from "@/features/posts/Carousel";
import { PostMeta } from "@/features/posts/PostMeta";
import {
  AiLabel,
  CoAuthors,
  CollabInvite,
} from "@/features/posts/options/Collab";
import { Verified } from "@/shared/ui/Verified";
import { OwnPostMenu } from "@/features/posts/OwnPostMenu";
import { HeaderFollow } from "@/features/profile/FollowButton";
import { LoadError } from "@/features/profile/LoadError";
import { AuthorAvatar } from "@/features/stories/AuthorAvatar";
import { formatAgo, formatDate } from "@/shared/i18n/dates";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogFrame, DialogTitle } from "@/shared/ui/dialog";
import { SafeLink } from "@/shared/ui/SafeLink";
import { Skeleton } from "@/shared/ui/skeleton";
import { Comments } from "./Comments";
import { DoubleTapLike } from "./DoubleTapLike";
import { PostActions } from "./PostActions";
import { PostMenu } from "./PostMenu";
import { PostNote, useTasteNote } from "./PostNote";
import { RowsSkeleton } from "./RowsSkeleton";

// Равзана бо панел ва ду тирча дар экран меғунҷад. Барои панел ҳадди ками баландӣ 480px аст:
// акси паҳн онро пур мекунад ва канорҳояш бурида мешаванд, рах намемонад (мисли Instagram).
const ROOM = "(100vw - var(--panel) - 160px)";
const HEIGHT = `max(min(852px, 100dvh - 48px, ${ROOM} / var(--aspect)), min(480px, 100dvh - 48px))`;

// Пост болои шабака. ids: тартиби шабака барои тирчаҳои пеш ва пас.
export function PostDialog({
  id,
  ids,
  onChange,
  onClose,
}: {
  id: string;
  ids: string[];
  onChange: (id: string) => void;
  onClose: () => void;
}) {
  const t = useT();
  const { data: post, error, isFetching, refetch } = usePost(id);
  const gone = error?.status === 403 || error?.status === 404;
  const index = ids.indexOf(id);
  const previous = ids[index - 1];
  const next = index < 0 ? undefined : ids[index + 1];
  const arrow =
    "fixed top-1/2 size-8 -translate-y-1/2 bg-white text-[#0c1014] shadow hover:bg-white/85";
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogFrame
        className="flex max-w-[calc(100vw-160px)] [--panel:340px] md:w-fit lg:[--panel:500px]"
        onKeyDown={(event) => {
          // Танҳо худи ҳамин равзана: тугмаҳои равзанаи болоӣ ва майдони матн ин ҷо намеоянд.
          const target = event.target as HTMLElement;
          if (
            event.defaultPrevented ||
            !event.currentTarget.contains(target) ||
            target.matches("textarea, input")
          )
            return;
          const to = { ArrowLeft: previous, ArrowRight: next }[event.key];
          if (to) onChange(to);
        }}
      >
        {post && !gone ? (
          <Content key={id} post={post} onClose={onClose} />
        ) : (
          <div className="flex h-[min(600px,calc(100dvh-48px))] w-[calc(var(--panel)*2)] max-w-full">
            <DialogTitle className="sr-only">{t.posts.loading}</DialogTitle>
            {error ? (
              <div className="m-auto">
                {gone ? (
                  <p role="alert" className="p-8 text-center">
                    {t.posts.unavailable}
                  </p>
                ) : (
                  <LoadError
                    error={error}
                    pending={isFetching}
                    onRetry={() => refetch()}
                  />
                )}
              </div>
            ) : (
              <>
                <Skeleton className="h-full flex-1 rounded-none" />
                <div className="w-1/2 py-3">
                  <RowsSkeleton />
                </div>
              </>
            )}
          </div>
        )}
        {previous && (
          <Button
            variant="ghost"
            size="icon"
            className={`${arrow} left-3`}
            aria-label={t.posts.previousPost}
            onClick={() => onChange(previous)}
          >
            <ChevronLeft aria-hidden="true" className="size-4" />
          </Button>
        )}
        {next && (
          <Button
            variant="ghost"
            size="icon"
            className={`${arrow} right-3`}
            aria-label={t.posts.nextPost}
            onClick={() => onChange(next)}
          >
            <ChevronRight aria-hidden="true" className="size-4" />
          </Button>
        )}
      </DialogFrame>
    </Dialog>
  );
}

function Content({ post, onClose }: { post: Post; onClose: () => void }) {
  const t = useT();
  const me = useMe();
  const { timeZone } = me;
  const { locale } = useLocale();
  const panel = useRef<HTMLDivElement>(null);
  const { username, avatarMediaId } = post.author;
  const [slide, setSlide] = useState(0);
  const slideText = post.media[slide]?.text;
  const date = new Date(post.publishedAt ?? post.createdAt);
  const aspect = post.aspect ?? 1;
  const published = post.state === "PUBLISHED";
  const note = useTasteNote(post);
  const hasVideo = post.media.some((m) => m.mimeType.startsWith("video/"));
  const time = (
    <time
      dateTime={date.toISOString()}
      title={formatDate(date, locale, timeZone)}
      className="text-xs text-muted"
    >
      {formatAgo(date, locale, undefined, timeZone)}
    </time>
  );
  const media = <Carousel post={post} fill onSlide={setSlide} />;
  if (note.covers)
    return (
      <div className="flex min-h-60 w-[min(480px,calc(100vw-160px))] flex-col justify-center">
        <DialogTitle className="sr-only">{t.posts.by(username)}</DialogTitle>
        <PostMeta post={post} />
        <PostNote post={post} />
      </div>
    );
  return (
    <div
      className="flex h-(--height)"
      style={{ "--aspect": aspect, "--height": HEIGHT } as CSSProperties}
    >
      <DialogTitle className="sr-only">{t.posts.by(username)}</DialogTitle>
      <div
        // Нуқтаҳо болои акс меистанд, то дар зери он ҷойи холӣ намонад.
        className={`[&_[data-dots]]:absolute [&_[data-dots]]:inset-x-0 [&_[data-dots]]:bottom-3 ${hasVideo ? "bg-black [&_[data-dots]]:hidden" : "bg-surface"}`}
        style={{ width: `min(var(--height) * var(--aspect), ${ROOM})` }}
      >
        {published ? <DoubleTapLike post={post}>{media}</DoubleTapLike> : media}
      </div>
      <div ref={panel} className="flex w-(--panel) min-w-0 shrink-0 flex-col">
        <div className="flex h-15 shrink-0 items-center gap-3 border-b border-line pr-1 pl-4">
          <AuthorAvatar author={post.author} />
          <span className="flex min-w-0 flex-1 items-center gap-1 text-sm">
            <SafeLink
              href={`/${username}`}
              onNavigate={onClose}
              className="truncate text-sm font-semibold"
            >
              {username}
            </SafeLink>
            <Verified on={post.author.verified} />
            <CoAuthors post={post} />
          </span>
          {post.authorId === me.id ? (
            <OwnPostMenu post={post} onDeleted={onClose} />
          ) : (
            <>
              <HeaderFollow post={post} />
              <PostMenu post={post} />
            </>
          )}
        </div>
        <PostNote post={post} />
        {post.aiLabel && <AiLabel className="px-4 pt-2 text-xs text-muted" />}
        <div className="pt-2 empty:hidden">
          <CollabInvite post={post} />
        </div>
        <Comments
          post={post}
          onNavigate={onClose}
          className="min-h-0 flex-1"
          intro={
            (slideText || post.caption) && (
              <div className="flex gap-3 px-4 py-2">
                <Avatar
                  name={username}
                  mediaId={avatarMediaId}
                  className="size-8 text-sm"
                />
                <div className="min-w-0 flex-1 [&>div]:px-0 [&>div]:pt-0">
                  <Caption
                    username={username}
                    text={slideText || post.caption!}
                    short={false}
                    translate={
                      post.translatable && !slideText ? post.id : undefined
                    }
                  />
                  {time}
                </div>
              </div>
            )
          }
        >
          {published && (
            <div className="border-t border-line px-3 pt-1 pb-3">
              <PostActions
                post={post}
                onComments={() =>
                  panel.current?.querySelector("textarea")?.focus()
                }
              />
              <p className="px-1">{time}</p>
            </div>
          )}
        </Comments>
      </div>
    </div>
  );
}
