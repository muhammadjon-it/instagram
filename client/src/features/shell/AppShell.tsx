"use client";

import { cn } from "cn";
import { useParams, usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useMe, useUnread } from "@/features/auth/session";
import { useLive } from "@/features/direct/live";
import { MessagesDock } from "@/features/direct/MessagesDock";
import { useUnreadUpdates } from "@/features/notifications/useNotifications";
import { RightPanel } from "@/features/explore/RightPanel";
import { CreateDialog } from "@/features/posts/create/CreateDialog";
import { onHomeClick } from "@/features/posts/feedStore";
import { CreateReel } from "@/features/reels/create/CreateReel";
import { MiniReel } from "@/features/reels/MiniReel";
import { CallLayer } from "@/features/calls/CallLayer";
import { Composer } from "@/features/stories/Composer";
import { StoryViewer } from "@/features/stories/StoryViewer";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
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
import { PhoneBar } from "./PhoneBar";

// Менюи барнома. Аз 768px дар чап, дар телефон дар боло ва поён. Андозаҳо: DESIGN-TZ, боби 3.
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  // Профил шабакаи васеъ дорад (4 × 263px), саҳифаҳои дигар 680px.
  const params = useParams();
  const isWide =
    "username" in params ||
    /^\/(settings|accounts|archive\/stories|explore)(\/|$)/.test(pathname);
  const isHome = pathname === "/";
  // Панели admin дар компютер рӯйхат ва маводро паҳлӯи ҳам нишон медиҳад (043-AC16).
  const isAdmin = /^\/admin(\/|$)/.test(pathname);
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
      {!isDirect && !isReels && <PhoneBar />}
      {/* Home: лента ва панел дар миёнаи тамоми равзана, мисли Instagram (design/instagram-spec.md). */}
      <div
        className={cn(
          "mx-auto flex justify-center gap-20 md:pl-18",
          !isDirect && !isReels && "max-md:pt-13 max-md:pb-(--nav)",
          isHome && "desktop:pl-0",
        )}
      >
        <main
          className={cn(
            "w-full min-w-0",
            isDirect
              ? "md:border-l md:border-line"
              : isReels || isAdmin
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
      {!isChat && <BottomMenu dark={isReels} />}
      {!isAdmin && <MessagesDock />}
      <NotificationsPanel />
      <CreateDialog />
      <CreateReel />
      <MiniReel />
      <Composer />
      <StoryViewer />
      <CallLayer />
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

// Панели гирд болои саҳифа меистад, мисли барномаи Instagram. Ҷойи он: --nav дар globals.css.
function BottomMenu({ dark }: { dark: boolean }) {
  const t = useT();
  const { username, avatarMediaId } = useMe();
  const unread = useUnread();
  return (
    <nav
      aria-label={t.shell.menu}
      data-theme={dark ? "dark" : undefined}
      className="fixed inset-x-4 bottom-4 z-30 flex h-14 items-center rounded-full border border-line bg-bg/85 px-1.5 text-ink shadow-[0_4px_24px_rgb(0_0_0/0.18)] backdrop-blur-xl md:hidden [&>a[aria-current]]:bg-ink/12"
    >
      <NavLink href="/" icon={HomeIcon} label={t.shell.home} compact />
      <NavLink href="/reels" icon={ReelsIcon} label={t.shell.reels} compact />
      <NavLink
        href="/direct"
        icon={MessagesIcon}
        label={t.shell.messages}
        unread={unread?.messages}
        badge="bottom"
        compact
      />
      <NavLink
        href="/explore"
        icon={SearchIcon}
        label={t.shell.search}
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
