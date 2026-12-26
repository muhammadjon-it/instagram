"use client";

import { Bookmark, Camera, Grid3x3, Pin, SquareUser } from "lucide-react";
import { Tabs } from "radix-ui";
import { useState, type ElementType, type ReactNode } from "react";
import {
  PostGrid,
  PROFILE_GRID,
  RepostGrid,
} from "@/features/interactions/ProfileGrid";
import { RepostIcon } from "@/features/interactions/RepostIcon";
import { SavedGrid } from "@/features/interactions/SavedPage";
import { REEL_GRID, ReelTile } from "@/features/reels/ReelGrid";
import { ReelsIcon } from "@/features/shell/NavIcons";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { SafeLink } from "@/shared/ui/SafeLink";
import { Skeleton } from "@/shared/ui/skeleton";
import { Button } from "@/shared/ui/button";
import { ArrangeDialog } from "./ArrangeDialog";
import { formatCount } from "./format";
import { LoadError } from "./LoadError";
import { LoadMore } from "./LoadMore";
import { TaggedGrid } from "./TaggedGrid";
import { useContent, type ContentKind, type Profile } from "./useProfile";

const TABS = [
  ["posts", Grid3x3],
  ["reels", ReelsIcon],
  ["saved", Bookmark],
  ["reposts", RepostIcon],
  ["tagged", SquareUser],
] as const;

export function ProfileTabs({ profile }: { profile: Profile }) {
  const t = useT();
  // Захирашударо танҳо соҳиб мебинад (R-122).
  const tabs = TABS.filter(([name]) => name !== "saved" || profile.isOwner);
  return (
    <Tabs.Root defaultValue="posts" className="mx-auto max-w-[935px]">
      <Tabs.List
        aria-label={t.shell.profile}
        className="flex border-b border-line"
      >
        {tabs.map(([name, Icon]) => (
          <Tabs.Trigger
            key={name}
            value={name}
            title={t.profile.tabs[name]}
            aria-label={t.profile.tabs[name]}
            className="relative flex h-12 flex-1 items-center justify-center text-muted transition-colors duration-150 after:absolute after:-bottom-px after:h-0.5 after:w-16 hover:text-ink data-[state=active]:text-ink data-[state=active]:after:bg-ink"
          >
            <Icon className="size-6" aria-hidden="true" />
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      {tabs.map(([name]) => (
        <Tabs.Content key={name} value={name} className="pt-0.5">
          {name === "posts" || name === "reels" ? (
            <ContentGrid profile={profile} kind={name} />
          ) : name === "saved" ? (
            <SavedGrid />
          ) : name === "reposts" ? (
            <RepostGrid accountId={profile.id} />
          ) : (
            <TaggedGrid accountId={profile.id} isOwner={profile.isOwner} />
          )}
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
}

function ContentGrid({
  profile,
  kind,
}: {
  profile: Profile;
  kind: ContentKind;
}) {
  const t = useT();
  const content = useContent(profile.id, kind);
  const { locale } = useLocale();
  const [arranging, setArranging] = useState(false);
  if (content.isPending) return <GridSkeleton />;
  if (content.isError && !content.data)
    return (
      <LoadError
        error={content.error}
        pending={content.isFetching}
        onRetry={() => content.refetch()}
      />
    );
  const items = content.data.pages.flatMap((page) => page.items);
  if (!items.length)
    return (
      <Empty
        icon={kind === "posts" ? Camera : ReelsIcon}
        title={t.profile.empty[kind]}
      >
        {profile.isOwner && (
          <>
            {t.profile.emptyOwner}
            <SafeLink
              href={kind === "posts" ? "/create/post" : "/create/reel"}
              className="mt-4 block font-semibold text-link"
            >
              {t.profile.createFirst}
            </SafeLink>
          </>
        )}
      </Empty>
    );
  return (
    <>
      {kind === "posts" && profile.isOwner && items.length > 1 && (
        <div className="flex justify-end px-2 py-1">
          <Button variant="ghost" onClick={() => setArranging(true)}>
            {t.profileExtras.arrange}
          </Button>
        </div>
      )}
      {arranging && (
        <ArrangeDialog profile={profile} onClose={() => setArranging(false)} />
      )}
      {kind === "posts" ? (
        <PostGrid items={items} />
      ) : (
        <ul className={REEL_GRID}>
          {items.map((item) => (
            <li key={item.id}>
              <ReelTile
                id={item.id}
                username={profile.username}
                media={item.media[0]}
                likes={
                  typeof item.likeCount === "number"
                    ? formatCount(item.likeCount, locale)
                    : null
                }
              >
                {item.pinned && (
                  <Pin
                    className="pointer-events-none absolute top-2 right-2 size-5 fill-white text-white drop-shadow-md"
                    role="img"
                    aria-label={t.profile.pinned}
                  />
                )}
              </ReelTile>
            </li>
          ))}
        </ul>
      )}
      <LoadMore query={content} />
    </>
  );
}

export function Empty({
  icon: Icon,
  title,
  children,
}: {
  icon: ElementType;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <span className="mb-4 flex size-16 items-center justify-center rounded-full border-2 border-ink">
        <Icon className="size-8" strokeWidth={1.5} aria-hidden="true" />
      </span>
      <h2 className="text-xl font-extrabold">{title}</h2>
      {children && (
        <div className="mt-2 max-w-80 text-sm text-muted">{children}</div>
      )}
    </div>
  );
}

export const GridSkeleton = () => (
  <div className={PROFILE_GRID}>
    {Array.from({ length: 9 }, (_, i) => (
      <Skeleton key={i} className="aspect-3/4 rounded-none" />
    ))}
  </div>
);
