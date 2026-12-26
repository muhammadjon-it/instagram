"use client";

import { cn } from "cn";
import { Archive, ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { useMe } from "@/features/auth/session";
import { InstantArchive } from "@/features/instants/InstantArchive";
import { LiveArchive } from "@/features/live/LiveArchive";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { Empty, GridSkeleton } from "@/features/profile/ProfileTabs";
import { ScheduledGrid } from "@/features/posts/options/Scheduled";
import { StoryArchive } from "@/features/stories/StoryArchive";
import { useT } from "@/shared/i18n/LocaleProvider";
import { buttonVariants } from "@/shared/ui/button";
import { SafeLink } from "@/shared/ui/SafeLink";
import { useArchive } from "./api";
import { PostTile, TILES } from "./PostTile";

const TABS = [
  ["stories", "/archive/stories"],
  ["posts", "/archive"],
  ["instants", "/archive/instants"],
  ["live", "/archive/live"],
  ["scheduled", "/archive/scheduled"],
] as const;

// Сарлавҳаи се саҳифаи Бойгонӣ. Ҳар таб суроғаи худро дорад.
function ArchiveFrame({
  tab,
  children,
}: {
  tab: (typeof TABS)[number][0];
  children: ReactNode;
}) {
  const t = useT();
  const { username } = useMe();
  return (
    <div className="mx-auto w-full max-w-[935px] py-4 md:px-5 md:py-6">
      <div className="flex items-center gap-1 px-2 pb-2 md:px-0">
        <SafeLink
          href={`/${username}`}
          aria-label={t.common.back}
          className={buttonVariants({ variant: "ghost", size: "icon" })}
        >
          <ArrowLeft aria-hidden="true" />
        </SafeLink>
        <h1 className="text-xl font-bold">{t.interactions.archiveTitle}</h1>
      </div>
      <nav
        aria-label={t.interactions.archiveTitle}
        className="flex [scrollbar-width:none] overflow-x-auto border-b border-line px-1.5 md:px-0"
      >
        {TABS.map(([name, href]) => (
          <SafeLink
            key={name}
            href={href}
            aria-current={tab === name ? "page" : undefined}
            className={cn(
              "flex h-12 shrink-0 items-center border-b-2 px-2.5 text-sm font-semibold md:px-4",
              tab === name
                ? "border-ink"
                : "border-transparent text-muted hover:text-ink",
            )}
          >
            {name === "instants"
              ? t.instants.archive
              : name === "live"
                ? t.live.archive.tab
                : name === "scheduled"
                  ? t.options.scheduled
                  : t.stories.archive[name]}
          </SafeLink>
        ))}
      </nav>
      {children}
    </div>
  );
}

export function StoryArchivePage() {
  const t = useT();
  return (
    <ArchiveFrame tab="stories">
      <p className="px-4 py-4 text-center text-xs text-muted">
        {t.stories.archive.onlyYou}
      </p>
      <StoryArchive />
    </ArchiveFrame>
  );
}

export function ScheduledPage() {
  const t = useT();
  return (
    <ArchiveFrame tab="scheduled">
      <p className="px-4 py-4 text-center text-xs text-muted">
        {t.options.scheduledHint}
      </p>
      <ScheduledGrid />
    </ArchiveFrame>
  );
}

export function InstantArchivePage() {
  return (
    <ArchiveFrame tab="instants">
      <InstantArchive />
    </ArchiveFrame>
  );
}

export function LiveArchivePage() {
  const t = useT();
  return (
    <ArchiveFrame tab="live">
      <p className="px-4 py-4 text-center text-xs text-muted">
        {t.live.archive.hint}
      </p>
      <LiveArchive />
    </ArchiveFrame>
  );
}

// Баргардонидан ва ҳазф дар менюи худи пост ҳастанд.
export function ArchivePage() {
  return (
    <ArchiveFrame tab="posts">
      <div className="pt-4">
        <PostArchive />
      </div>
    </ArchiveFrame>
  );
}

function PostArchive() {
  const t = useT();
  const query = useArchive();
  const posts = query.data?.pages.flatMap((page) => page.posts);
  return (
    <>
      {posts ? (
        posts.length ? (
          <ul className={TILES}>
            {posts.map((post) => (
              <li key={post.id}>
                <PostTile post={post} />
              </li>
            ))}
          </ul>
        ) : (
          <Empty icon={Archive} title={t.interactions.archiveEmpty} />
        )
      ) : query.error ? (
        <LoadError
          error={query.error}
          pending={query.isFetching}
          onRetry={() => query.refetch()}
        />
      ) : (
        <GridSkeleton />
      )}
      <LoadMore query={query} />
    </>
  );
}
