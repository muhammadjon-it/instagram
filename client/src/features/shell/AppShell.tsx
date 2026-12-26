"use client";

import { cn } from "cn";
import { useParams, usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useMe, useUnread } from "@/features/auth/session";
import { SuggestedPanel } from "@/features/explore/Suggestions";
import { useLive } from "@/features/direct/live";
import { useUnreadUpdates } from "@/features/notifications/useNotifications";
import { CreateDialog } from "@/features/posts/create/CreateDialog";
import { onHomeClick } from "@/features/posts/feedStore";
import { CreateReel } from "@/features/reels/create/CreateReel";
import { Composer } from "@/features/stories/Composer";
import { StoryViewer } from "@/features/stories/StoryViewer";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Logo } from "@/shared/ui/Logo";
import { SafeLink } from "@/shared/ui/SafeLink";
import { CreateMenu } from "./CreateMenu";
import { MoreMenu } from "./MoreMenu";
import {
  GlyphIcon,
  HeartIcon,
  HomeIcon,
  MessagesIcon,
  ReelsIcon,
  SearchIcon,
} from "./NavIcons";
import { NavItemContent, navItemClass } from "./NavItem";
import { NavLink } from "./NavLink";
import { NotificationsPanel } from "./NotificationsPanel";
import { usePanel } from "./panelStore";

// Менюи барнома. Аз 768px дар чап, дар телефон дар боло ва поён. Андозаҳо: DESIGN-TZ, боби 3.
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  // Профил шабакаи васеъ дорад (4 × 263px), саҳифаҳои дигар 680px.
  const params = useParams();
  const isWide =
    "username" in params ||
    /^\/(settings|accounts|archive\/stories)(\/|$)/.test(pathname);
  const isHome = pathname === "/";
  // Direct тамоми экранро мегирад: рӯйхат ва чат. Дар телефон чати кушода меню надорад.
  const isDirect = /^\/direct(\/|$)/.test(pathname);
  const isChat = pathname.startsWith("/direct/t/");
  // Reels дар телефон тамоми экранро мегирад, дар компютер видео дар марказ аст.
  const isReels = /^\/reels(\/|$)/.test(pathname);
  const setNotifications = usePanel((state) => state.setNotifications);
  useUnreadUpdates();
  useLive();
  useEffect(() => setNotifications(false), [pathname, setNotifications]);
  return (
    <>
      <SideMenu />
      {!isDirect && !isReels && <TopBar />}
      {/* Home: лента ва панел дар миёнаи тамоми равзана, мисли Instagram (design/instagram-spec.md). */}
      <div
        className={cn(
          "mx-auto flex justify-center gap-20 md:pl-18",
          !isDirect && !isReels && "max-md:pt-13 max-md:pb-12.5",
          isHome && "desktop:pl-0",
        )}
      >
        <main
          className={cn(
            "w-full min-w-0",
            isDirect
              ? "md:border-l md:border-line"
              : isReels
                ? "max-w-none"
                : isWide
                  ? "max-w-[1064px]"
                  : "max-w-[680px]",
            isHome && "desktop:max-w-[630px]",
          )}
        >
          {children}
        </main>
        {isHome && <RightPanel />}
      </div>
      {!isChat && <BottomMenu />}
      <NotificationsPanel />
      <CreateDialog />
      <CreateReel />
      <Composer />
      <StoryViewer />
    </>
  );
}

function SideMenu() {
  const t = useT();
  const { username, avatarMediaId } = useMe();
  const unread = useUnread();
  const { notifications, setNotifications } = usePanel();
  return (
    <nav
      aria-label={t.shell.menu}
      className="group/nav fixed inset-y-0 left-0 z-50 flex w-18 flex-col overflow-hidden bg-bg py-6 transition-[width] duration-150 hover:w-[238px] has-focus-visible:w-[238px] max-md:hidden"
    >
      {/* Дар экрани паст бандҳо ҳаракат мекунанд, лого ва More дар ҷояшон мемонанд. */}
      <SafeLink
        href="/"
        aria-label="Instagram"
        onClick={onHomeClick}
        className="mx-3 flex h-14 w-12 shrink-0 items-center justify-center rounded-xl hover:bg-surface"
      >
        <GlyphIcon />
      </SafeLink>
      <div className="flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto px-3 [scrollbar-width:none]">
        <NavLink href="/" icon={HomeIcon} label={t.shell.home} />
        <NavLink href="/reels" icon={ReelsIcon} label={t.shell.reels} />
        <NavLink
          href="/direct"
          icon={MessagesIcon}
          label={t.shell.messages}
          unread={unread?.messages}
          badge="bottom"
        />
        <NavLink href="/explore" icon={SearchIcon} label={t.shell.search} />
        <button
          type="button"
          data-notifications
          aria-expanded={notifications}
          onClick={() => setNotifications(!notifications)}
          className={navItemClass(notifications)}
        >
          <NavItemContent
            icon={HeartIcon}
            label={t.shell.notifications}
            active={notifications}
            unread={unread?.notifications}
          />
        </button>
        <CreateMenu />
        <NavLink
          href={`/${username}`}
          image={
            <Avatar
              name={username}
              mediaId={avatarMediaId}
              className="size-6 text-xs"
            />
          }
          label={t.shell.profile}
        />
      </div>
      <div className="px-3">
        <MoreMenu />
      </div>
    </nav>
  );
}

function TopBar() {
  const t = useT();
  const unread = useUnread();
  return (
    <header className="fixed inset-x-0 top-0 z-30 flex h-13 items-center justify-between border-b border-line bg-bg pl-4 md:hidden">
      <SafeLink
        href="/"
        aria-label="Instagram"
        onClick={onHomeClick}
        className="flex h-11 items-center"
      >
        <Logo className="size-7" />
      </SafeLink>
      <div className="flex w-14">
        <NavLink
          href="/notifications"
          icon={HeartIcon}
          label={t.shell.notifications}
          unread={unread?.notifications}
          compact
        />
      </div>
    </header>
  );
}

function BottomMenu() {
  const t = useT();
  const { username, avatarMediaId } = useMe();
  const unread = useUnread();
  return (
    <nav
      aria-label={t.shell.menu}
      className="fixed inset-x-0 bottom-0 z-30 flex h-12.5 border-t border-line bg-bg md:hidden"
    >
      <NavLink href="/" icon={HomeIcon} label={t.shell.home} compact />
      <NavLink
        href="/explore"
        icon={SearchIcon}
        label={t.shell.search}
        compact
      />
      <NavLink href="/reels" icon={ReelsIcon} label={t.shell.reels} compact />
      <CreateMenu compact />
      <NavLink
        href="/direct"
        icon={MessagesIcon}
        label={t.shell.messages}
        unread={unread?.messages}
        badge="bottom"
        compact
      />
      <NavLink
        href={`/${username}`}
        image={
          <Avatar
            name={username}
            mediaId={avatarMediaId}
            className="size-6 text-xs"
          />
        }
        label={t.shell.profile}
        compact
      />
    </nav>
  );
}

function RightPanel() {
  const t = useT();
  const me = useMe();
  return (
    <aside
      aria-label={t.shell.profile}
      className="hidden w-[319px] shrink-0 pt-9 desktop:block"
    >
      <SafeLink
        href={`/${me.username}`}
        className="flex items-center gap-3 rounded-xl"
      >
        <Avatar name={me.username} mediaId={me.avatarMediaId} />
        <span className="min-w-0 text-sm">
          <span className="block truncate font-semibold">{me.username}</span>
          <span className="block truncate text-muted">{me.displayName}</span>
        </span>
      </SafeLink>
      <SuggestedPanel />
    </aside>
  );
}
