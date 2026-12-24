"use client";

import {
  Bookmark,
  Camera,
  Clapperboard,
  Copy,
  Grid3x3,
  Heart,
  Pin,
  Repeat2,
  SquareUser,
  type LucideIcon,
} from "lucide-react";
import { Tabs } from "radix-ui";
import { useState, type ReactNode } from "react";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { SafeLink } from "@/shared/ui/SafeLink";
import { Skeleton } from "@/shared/ui/skeleton";
import { formatCount } from "./format";
import { LoadError } from "./LoadError";
import { LoadMore } from "./LoadMore";
import { PostViewer } from "./PostViewer";
import {
  useContent,
  type ContentItem,
  type ContentKind,
  type Profile,
} from "./useProfile";

const TABS = [
  ["posts", Grid3x3],
  ["reels", Clapperboard],
  ["saved", Bookmark],
  ["reposts", Repeat2],
  ["tagged", SquareUser],
] as const;

const GRID = "grid grid-cols-3 gap-0.5 md:grid-cols-4 md:gap-1";

export function ProfileTabs({ profile }: { profile: Profile }) {
  const t = useT();
  // Захирашударо танҳо соҳиб мебинад (R-122).
  const tabs = TABS.filter(([name]) => name !== "saved" || profile.isOwner);
  return (
    <Tabs.Root defaultValue="posts">
      <Tabs.List
        aria-label={t.shell.profile}
        className="flex border-b border-line md:justify-center md:gap-12"
      >
        {tabs.map(([name, Icon]) => (
          <Tabs.Trigger
            key={name}
            value={name}
            title={t.profile.tabs[name]}
            aria-label={t.profile.tabs[name]}
            className="-mb-px flex h-12 flex-1 items-center justify-center border-b-2 border-transparent text-muted transition-colors duration-150 hover:text-ink data-[state=active]:border-ink data-[state=active]:text-ink md:w-16 md:flex-none"
          >
            <Icon className="size-6" strokeWidth={1.8} aria-hidden="true" />
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      {tabs.map(([name, Icon]) => (
        <Tabs.Content key={name} value={name} className="pt-0.5 md:pt-1">
          {name === "posts" || name === "reels" ? (
            <ContentGrid profile={profile} kind={name} />
          ) : (
            // Захира, бознашр ва қайд дар 004 ва 006 сохта мешаванд: ҳоло дар база чунин мавод нест.
            <Empty icon={Icon} title={t.profile.empty[name]}>
              {name === "saved" && t.profile.savedHint}
            </Empty>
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
  const [openId, setOpenId] = useState<string | null>(null);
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
  const open = items.find((item) => item.id === openId);
  if (!items.length)
    return (
      <Empty
        icon={kind === "posts" ? Camera : Clapperboard}
        title={t.profile.empty[kind]}
      >
        {profile.isOwner && (
          <>
            {t.profile.emptyOwner}
            <SafeLink
              href={kind === "posts" ? "/create/post" : "/create/reel"}
              className="mt-4 block font-semibold text-primary"
            >
              {t.profile.createFirst}
            </SafeLink>
          </>
        )}
      </Empty>
    );
  return (
    <>
      <ul className={GRID}>
        {items.map((item, index) => (
          <li key={item.id}>
            <Tile
              item={item}
              index={index + 1}
              onOpen={() => setOpenId(item.id)}
            />
          </li>
        ))}
      </ul>
      <LoadMore query={content} />
      {open && (
        <PostViewer
          item={open}
          profile={profile}
          onClose={() => setOpenId(null)}
        />
      )}
    </>
  );
}

function Tile({
  item,
  index,
  onOpen,
}: {
  item: ContentItem;
  index: number;
  onOpen: () => void;
}) {
  const t = useT();
  const { locale } = useLocale();
  const likes = item.likeCount ?? 0;
  const [cover] = item.media;
  const isVideo = cover?.mimeType.startsWith("video/");
  const marks: [boolean, LucideIcon, string][] = [
    [item.pinned, Pin, t.profile.pinned],
    [item.media.length > 1, Copy, t.profile.carousel],
    [
      Boolean(isVideo) && item.media.length === 1,
      Clapperboard,
      t.profile.video,
    ],
  ];
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group relative block aspect-3/4 w-full overflow-hidden bg-surface focus-visible:z-10"
    >
      <span className="sr-only">{t.profile.openPost(index)}</span>
      {isVideo ? (
        <video
          src={`${cover.url}#t=0.1`}
          muted
          playsInline
          preload="metadata"
          className="size-full object-cover"
        />
      ) : (
        cover && (
          <img
            src={cover.url}
            alt={item.caption ?? ""}
            loading="lazy"
            className="size-full object-cover"
          />
        )
      )}
      <span className="absolute top-2 right-2 flex gap-1.5 text-white drop-shadow-md">
        {marks.map(
          ([shown, Icon, label]) =>
            shown && (
              <Icon
                key={label}
                className="size-5 fill-white/90"
                role="img"
                aria-label={label}
              />
            ),
        )}
      </span>
      {item.kind === "posts" && (
        <span className="absolute inset-0 flex items-center justify-center gap-2 bg-black/40 font-bold text-white opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
          <Heart className="size-5 fill-white" aria-hidden="true" />
          <span aria-hidden="true">{formatCount(likes, locale)}</span>
          <span className="sr-only">
            {t.profile.likes(likes, formatCount(likes, locale))}
          </span>
        </span>
      )}
    </button>
  );
}

export function Empty({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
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
  <div className={GRID}>
    {Array.from({ length: 8 }, (_, i) => (
      <Skeleton key={i} className="aspect-3/4 rounded-none" />
    ))}
  </div>
);
