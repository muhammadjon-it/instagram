"use client";

import { CalendarClock } from "lucide-react";
import { useMe } from "@/features/auth/session";
import { LoadError } from "@/features/profile/LoadError";
import { Empty, GridSkeleton } from "@/features/profile/ProfileTabs";
import { formatDateTime } from "@/shared/i18n/dates";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { SafeLink } from "@/shared/ui/SafeLink";
import { PostTile, TILES } from "@/features/interactions/PostTile";
import { useScheduledPosts, type Post } from "../api";

function useTime() {
  const { locale } = useLocale();
  const { timeZone } = useMe();
  return (post: Post) =>
    post.publishAt
      ? formatDateTime(new Date(post.publishAt), locale, timeZone)
      : "";
}

export function ScheduledNote({ post }: { post: Post }) {
  const words = useT().options;
  const time = useTime();
  return (
    <p role="status" className="px-3 pb-2 text-sm text-muted">
      {words.scheduledFor(time(post))}
    </p>
  );
}

// Файлҳо тайёр шуданд, нашр баъдтар (018-AC5).
export function ScheduledDone({
  post,
  onOpen,
}: {
  post: Post;
  onOpen: () => void;
}) {
  const words = useT().options;
  const time = useTime();
  return (
    <>
      <CalendarClock
        className="size-24 text-primary"
        strokeWidth={1}
        aria-hidden="true"
      />
      <p role="status" className="text-xl font-bold">
        {words.scheduledDone}
      </p>
      <p className="text-sm text-muted">{words.scheduledFor(time(post))}</p>
      <Button asChild size="profile">
        <SafeLink href="/archive/scheduled" onClick={onOpen}>
          {words.toScheduled}
        </SafeLink>
      </Button>
    </>
  );
}

export function ScheduledGrid() {
  const words = useT().options;
  const time = useTime();
  const { data, error, isFetching, refetch } = useScheduledPosts();
  if (!data)
    return error ? (
      <LoadError error={error} pending={isFetching} onRetry={() => refetch()} />
    ) : (
      <GridSkeleton />
    );
  if (!data.posts.length)
    return <Empty icon={CalendarClock} title={words.scheduledEmpty} />;
  return (
    <ul className={TILES} aria-label={words.scheduled}>
      {data.posts.map((post) => (
        <li key={post.id} className="relative">
          <PostTile post={post} />
          <p className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/60 p-2 text-xs text-white">
            {time(post)}
          </p>
        </li>
      ))}
    </ul>
  );
}
