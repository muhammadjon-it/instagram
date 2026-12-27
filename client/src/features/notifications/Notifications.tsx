"use client";

import { cn } from "cn";
import { Heart } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useMe, useUnread } from "@/features/auth/session";
import { RowsSkeleton } from "@/features/interactions/RowsSkeleton";
import { FollowButton } from "@/features/profile/FollowButton";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { Empty } from "@/features/profile/ProfileTabs";
import { RequestButtons } from "@/features/profile/RequestButtons";
import { usePeople } from "@/features/profile/useProfile";
import { formatAgo, formatDate } from "@/shared/i18n/dates";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { SafeLink } from "@/shared/ui/SafeLink";
import { showToast } from "@/shared/ui/toast";
import {
  useNotifications,
  useRead,
  type Filter,
  type Notification,
} from "./useNotifications";

const tabs = ["all", "following", "requests"] as const;
type Tab = (typeof tabs)[number];

// Мундариҷаи панели компютер ва саҳифаи телефон. onNavigate: панелро мебандад.
export function Notifications({ onNavigate }: { onNavigate?: () => void }) {
  const t = useT();
  const [tab, setTab] = useState<Tab>("all");
  const unread = useUnread()?.notifications ?? 0;
  const read = useRead();
  return (
    <>
      <div className="flex flex-wrap items-center gap-2 px-4 pb-3 md:px-6">
        <div
          role="group"
          aria-label={t.notifications.filters}
          className="flex flex-wrap gap-2"
        >
          {tabs.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={tab === name}
              onClick={() => setTab(name)}
              className={cn(
                "h-8 rounded-full px-4 text-sm font-semibold",
                tab === name ? "bg-ink text-bg" : "bg-secondary hover:bg-line",
              )}
            >
              {t.notifications[name]}
            </button>
          ))}
        </div>
        {unread > 0 && tab !== "requests" && (
          <button
            type="button"
            onClick={() => read.mutate(undefined)}
            className="ml-auto min-h-8 text-sm font-semibold text-link"
          >
            {t.notifications.markAll}
          </button>
        )}
      </div>
      {tab === "requests" ? (
        <Requests onNavigate={onNavigate} />
      ) : (
        <List key={tab} filter={tab} onNavigate={onNavigate} />
      )}
    </>
  );
}

function List({
  filter,
  onNavigate,
}: {
  filter: Filter;
  onNavigate?: () => void;
}) {
  const t = useT();
  const { timeZone } = useMe();
  const query = useNotifications(filter);
  const { refetch } = query;
  // Огоҳиномаи нав омад: рӯйхати кушода низ нав мешавад.
  const unread = useUnread()?.notifications ?? 0;
  const before = useRef(unread);
  useEffect(() => {
    if (unread > before.current) refetch();
    before.current = unread;
  }, [unread, refetch]);
  if (!query.data)
    return query.error ? (
      <LoadError
        error={query.error}
        pending={query.isFetching}
        onRetry={() => refetch()}
      />
    ) : (
      <RowsSkeleton />
    );
  const rows = query.data.pages.flatMap((page) => page.notifications);
  if (!rows.length)
    return (
      <Empty
        icon={Heart}
        title={
          filter === "all"
            ? t.notifications.empty
            : t.notifications.followingEmpty
        }
      >
        {filter === "all" && t.notifications.emptyHint}
      </Empty>
    );
  const groups = Object.groupBy(rows, (row) =>
    groupOf(new Date(row.createdAt), timeZone),
  );
  return (
    <>
      {order.map(
        (group) =>
          groups[group] && (
            <section key={group} aria-labelledby={`n-${filter}-${group}`}>
              <h2
                id={`n-${filter}-${group}`}
                className="px-4 pt-4 pb-1 font-bold md:px-6"
              >
                {t.notifications.groups[group]}
              </h2>
              <ul>
                {groups[group].map((row) => (
                  <Row key={row.id} row={row} onNavigate={onNavigate} />
                ))}
              </ul>
            </section>
          ),
      )}
      <LoadMore query={query} />
    </>
  );
}

const order = ["today", "week", "month", "earlier"] as const;
const DAY = 86_400_000;
function groupOf(date: Date, timeZone: string | null) {
  const now = new Date();
  if (formatDate(date, "en", timeZone) === formatDate(now, "en", timeZone))
    return "today";
  const days = (now.getTime() - date.getTime()) / DAY;
  return days < 7 ? "week" : days < 30 ? "month" : "earlier";
}

const PROFILE_KINDS = ["FOLLOW", "FOLLOW_REQUEST", "FOLLOW_ACCEPTED"];

function Row({
  row,
  onNavigate,
}: {
  row: Notification;
  onNavigate?: () => void;
}) {
  const t = useT();
  const { locale } = useLocale();
  const { timeZone } = useMe();
  const read = useRead();
  const { id, kind, actor, post, story } = row;
  const media = post?.media ?? story?.media;
  const date = new Date(row.createdAt);
  const open = () => {
    if (!row.read) read.mutate(id);
  };
  const content = (
    <>
      <Avatar name={actor.username} mediaId={actor.avatarMediaId} />
      <span className="min-w-0 flex-1 text-sm break-words">
        {kind === "CONTENT_REMOVED" ? (
          <>
            <span className="font-semibold">{t.notifications.removed}</span>
            {row.removed && `: ${t.interactions.reasons[row.removed.reason]}`}
          </>
        ) : (
          <>
            <span className="font-semibold">{actor.username}</span>{" "}
            {t.notifications.text[kind]}
          </>
        )}
        {row.text && <span className="line-clamp-2">«{row.text}»</span>}{" "}
        <time
          dateTime={row.createdAt}
          title={formatDate(date, locale, timeZone)}
          className="text-muted"
        >
          {formatAgo(date, locale, undefined, timeZone)}
        </time>
      </span>
      {media && <Preview media={media} />}
      {!row.read && (
        <span
          role="img"
          aria-label={t.notifications.unread}
          className="size-2 shrink-0 rounded-full bg-primary"
        />
      )}
    </>
  );
  const style = cn(
    "flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left focus-visible:-outline-offset-2",
    kind === "FOLLOW_REQUEST" && "max-md:basis-full",
  );
  return (
    <li
      className={cn(
        "flex min-h-15 items-center gap-3 px-4 py-2 hover:bg-surface md:px-6",
        // Дар телефон ду тугмаи дархост дар сатри худ меистанд, вагарна барои матн ҷой намемонад.
        kind === "FOLLOW_REQUEST" && "max-md:flex-wrap max-md:justify-end",
        !row.read && "bg-surface",
      )}
    >
      {row.available ? (
        <SafeLink
          href={
            row.liveId
              ? `/live/${row.liveId}`
              : kind === "INSTANT_SCREENSHOT"
                ? "/archive/instants"
                : row.conversationId
                  ? `/direct/t/${row.conversationId}`
                  : row.collectionId
                    ? "/saved"
                    : story
                      ? `/stories/${story.username}/${story.id}`
                      : PROFILE_KINDS.includes(kind) || !post
                        ? `/${actor.username}`
                        : `/p/${post.id}`
          }
          className={style}
          onClick={open}
          onNavigate={onNavigate}
        >
          {content}
        </SafeLink>
      ) : (
        <button
          type="button"
          className={style}
          onClick={() => {
            open();
            showToast(t.notifications.unavailable, "error");
          }}
        >
          {content}
        </button>
      )}
      {kind === "FOLLOW_REQUEST" && <RequestButtons id={actor.id} />}
      {kind === "FOLLOW" && <FollowButton person={{ ...actor, isMe: false }} />}
    </li>
  );
}

function Preview({ media }: { media: { url: string; mimeType: string } }) {
  const style = "size-11 shrink-0 rounded object-cover";
  return media.mimeType.startsWith("video/") ? (
    <video
      src={`${media.url}#t=0.1`}
      muted
      playsInline
      preload="metadata"
      className={style}
    />
  ) : (
    <img src={media.url} alt="" loading="lazy" className={style} />
  );
}

function Requests({ onNavigate }: { onNavigate?: () => void }) {
  const t = useT();
  const { id } = useMe();
  const query = usePeople("requests", id, "");
  if (!query.data)
    return query.error ? (
      <LoadError
        error={query.error}
        pending={query.isFetching}
        onRetry={() => query.refetch()}
      />
    ) : (
      <RowsSkeleton />
    );
  const people = query.data.pages.flatMap((page) => page.items);
  if (!people.length && !query.hasNextPage)
    return (
      <p className="px-6 py-16 text-center text-muted">
        {t.profile.requestsEmpty}
      </p>
    );
  return (
    <>
      <ul aria-label={t.notifications.requests}>
        {people.map((person) => (
          <li
            key={person.id}
            className="flex min-h-15 flex-wrap items-center justify-end gap-3 px-4 py-2 md:flex-nowrap md:px-6"
          >
            <SafeLink
              href={`/${person.username}`}
              onNavigate={onNavigate}
              className="flex min-w-0 flex-1 items-center gap-3 rounded-lg max-md:basis-full"
            >
              <Avatar name={person.username} mediaId={person.avatarMediaId} />
              <span className="min-w-0 text-sm">
                <span className="block truncate font-semibold">
                  {person.username}
                </span>
                <span className="block truncate text-muted">
                  {person.displayName}
                </span>
              </span>
            </SafeLink>
            <RequestButtons id={person.id} />
          </li>
        ))}
      </ul>
      <LoadMore query={query} />
    </>
  );
}
