"use client";

import { Verified } from "@/shared/ui/Verified";
import {
  Bell,
  Camera,
  ChartNoAxesColumn,
  ChevronDown,
  ChevronRight,
  Ellipsis,
  Link2,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  Plus,
  QrCode,
  Send,
  Settings,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { ContactDialog, hasContact } from "@/features/business/ContactDialog";
import { useOpenChat } from "@/features/direct/NewMessage";
import { ProfileChannels } from "@/features/channels/ProfileChannels";
import { LiveBadge } from "@/features/live/LiveBadge";
import { ProfileNote } from "@/features/notes/ProfileNote";
import { LogoutDialog } from "@/features/settings/LogoutDialog";
import { useLeave } from "@/features/settings/MoreItems";
import { EDIT_PROFILE } from "@/features/settings/sections";
import { SwitchDialog } from "@/features/settings/SwitchDialog";
import { openComposer } from "@/features/stories/composerStore";
import { RingAvatar, useRingLabel } from "@/features/stories/StoryRing";
import { openViewer } from "@/features/stories/viewerStore";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/shared/ui/menu";
import { SafeLink } from "@/shared/ui/SafeLink";
import { AvatarMenu } from "./AvatarMenu";
import { ConfirmDialog, SMALL_DIALOG } from "./ConfirmDialog";
import { ProfileFollowButton } from "./FollowButton";
import { formatCount, linkLabel } from "./format";
import { PeopleDialog } from "./PeopleDialog";
import { ProfileSong } from "./ProfileSong";
import { ShareDialog } from "./ShareDialog";
import { useRestrict, type PeopleKind, type Profile } from "./useProfile";

type Open =
  | PeopleKind
  | "qr"
  | "share"
  | "logout"
  | "switch"
  | "block"
  | "links"
  | "contact";

const WIDE = "min-w-0 flex-1 px-2 hover:bg-line max-md:h-9 max-md:rounded-lg";
// Менюи танзимот мисли Instagram: 266px, ҳар сатр 50px.
const OWNER_MENU = "w-[266px] shadow-[0_4px_24px_rgb(0_0_0/0.15)]";
const ROW = "h-12.5";

export function ProfileHeader({ profile }: { profile: Profile }) {
  const t = useT();
  const restrict = useRestrict();
  const message = useOpenChat();
  const [open, setOpen] = useState<Open | null>(null);
  const close = () => setOpen(null);
  const { leave, pending: leaving } = useLeave(() => setOpen("logout"));
  const {
    id,
    username,
    isOwner,
    restriction,
    business,
    requestCount = 0,
  } = profile;
  const { blocked } = restriction;
  return (
    <header className="mx-auto flex max-w-[680px] flex-col gap-4 px-4 pt-7 pb-6 md:pt-9">
      <div className="flex items-center gap-5 md:gap-7">
        <div className="relative shrink-0">
          <ProfileNote profile={profile} />
          <ProfilePhoto profile={profile} />
          {isOwner && (
            <button
              type="button"
              aria-label={t.stories.add}
              onClick={() => openComposer()}
              className="absolute -right-1 -bottom-1 flex size-7 items-center justify-center rounded-full border-3 border-bg bg-ink text-bg md:hidden"
            >
              <Plus className="size-4" strokeWidth={3} aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 md:gap-2">
          <div className="relative flex items-center gap-1">
            <h1 className="text-xl leading-tight font-bold break-all md:text-2xl">
              {username}
            </h1>
            <Verified on={profile.verified} />
            {profile.visibility === "PRIVATE" && (
              <LockKeyhole
                className="ml-1 size-4 shrink-0"
                role="img"
                aria-label={t.profile.private}
              />
            )}
            {/* Дар телефон ном ивази ҳисобро мекушояд, танзимот дар «≡»-и боло аст. */}
            {isOwner && (
              <button
                type="button"
                aria-label={t.settings.more.switch}
                onClick={() => setOpen("switch")}
                className="flex h-8 items-center px-1 before:absolute before:-inset-y-1.5 before:inset-x-0 md:hidden"
              >
                <ChevronDown className="size-5" aria-hidden="true" />
              </button>
            )}
            <Menu modal={false}>
              <MenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className={isOwner ? "-my-2 max-md:hidden" : "-my-2"}
                  aria-label={t.profile.options}
                >
                  {isOwner ? (
                    <Settings aria-hidden="true" />
                  ) : (
                    <Ellipsis aria-hidden="true" />
                  )}
                </Button>
              </MenuTrigger>
              <MenuContent
                align={isOwner ? "center" : "end"}
                className={isOwner ? OWNER_MENU : undefined}
              >
                {isOwner ? (
                  <>
                    <MenuItem className={ROW} onSelect={() => setOpen("qr")}>
                      <QrCode className="size-5" aria-hidden="true" />
                      {t.profile.qrTitle}
                    </MenuItem>
                    <MenuItem className={ROW} asChild>
                      <SafeLink href="/settings/notifications">
                        <Bell className="size-5" aria-hidden="true" />
                        {t.shell.notifications}
                      </SafeLink>
                    </MenuItem>
                    <MenuItem className={ROW} asChild>
                      <SafeLink href="/settings">
                        <Settings className="size-5" aria-hidden="true" />
                        {t.profile.settings}
                      </SafeLink>
                    </MenuItem>
                    <MenuItem className={ROW} onSelect={() => setOpen("share")}>
                      <Send className="size-5" aria-hidden="true" />
                      {t.profile.share}
                    </MenuItem>
                    <MenuItem
                      className={ROW}
                      disabled={leaving}
                      onSelect={leave}
                    >
                      <LogOut className="size-5" aria-hidden="true" />
                      {t.auth.logout}
                    </MenuItem>
                  </>
                ) : (
                  <>
                    <MenuItem
                      className="text-danger-ink"
                      onSelect={() => setOpen("block")}
                    >
                      {blocked ? t.profile.unblock : t.profile.block}
                    </MenuItem>
                    {!blocked && (
                      <MenuItem
                        disabled={restrict.isPending}
                        onSelect={() =>
                          restrict.mutate({
                            id,
                            restricted: !restriction.restricted,
                          })
                        }
                      >
                        {restriction.restricted
                          ? t.profile.unrestrict
                          : t.profile.restrict}
                      </MenuItem>
                    )}
                    <MenuItem onSelect={() => setOpen("share")}>
                      {t.profile.share}
                    </MenuItem>
                  </>
                )}
              </MenuContent>
            </Menu>
          </div>
          {profile.displayName && (
            <p className="text-sm break-words">{profile.displayName}</p>
          )}
          {business && (
            <p className="text-sm text-muted">
              {t.business.categories[business.category]}
            </p>
          )}
          <Stats profile={profile} onOpen={setOpen} />
          <div className="max-md:hidden">
            <About profile={profile} onLinks={() => setOpen("links")} />
          </div>
        </div>
      </div>
      {profile.song && (
        <ProfileSong key={profile.song.audio.id} song={profile.song} />
      )}
      <div className="empty:hidden md:hidden">
        <About profile={profile} onLinks={() => setOpen("links")} />
      </div>
      {!blocked && <ProfileChannels accountId={id} />}
      {restriction.restricted && !blocked && (
        <p className="rounded-xl bg-surface px-4 py-3 text-sm">
          <span className="font-semibold">{t.profile.restricted}</span>
          <span className="mt-0.5 block text-muted">
            {t.profile.restrictHint}
          </span>
        </p>
      )}
      {isOwner && business && (
        <SafeLink
          href="/business"
          className="flex min-h-14 items-center gap-3 rounded-xl bg-surface px-4 py-2 text-sm transition-colors duration-150 hover:bg-line"
        >
          <ChartNoAxesColumn className="size-5 shrink-0" aria-hidden="true" />
          <span className="min-w-0">
            <span className="block font-semibold">{t.business.dashboard}</span>
            <span className="block text-ink/75">
              {t.business.dashboardHint}
            </span>
          </span>
          <ChevronRight
            className="ml-auto size-5 shrink-0"
            aria-hidden="true"
          />
        </SafeLink>
      )}
      <div className="flex gap-2">
        {isOwner ? (
          <>
            <Button asChild size="profile" variant="secondary" className={WIDE}>
              <SafeLink href={EDIT_PROFILE}>{t.profile.edit}</SafeLink>
            </Button>
            <Button
              size="profile"
              variant="secondary"
              className={`${WIDE} md:hidden`}
              onClick={() => setOpen("share")}
            >
              {t.profile.share}
            </Button>
            <Button
              asChild
              size="profile"
              variant="secondary"
              className={`${WIDE} max-md:hidden`}
            >
              <SafeLink href="/archive/stories">
                {t.profile.viewArchive}
              </SafeLink>
            </Button>
          </>
        ) : blocked ? (
          <Button
            size="profile"
            className="min-w-0 flex-1 px-2"
            onClick={() => setOpen("block")}
          >
            {t.profile.unblock}
          </Button>
        ) : (
          <ProfileFollowButton profile={profile} />
        )}
        {!isOwner && !blocked && (
          <Button
            size="profile"
            variant="secondary"
            className={WIDE}
            pending={message.isPending}
            onClick={() => message.mutate(id)}
          >
            {t.direct.message}
          </Button>
        )}
        {!isOwner && hasContact(business) && (
          <Button
            size="profile"
            variant="secondary"
            className={WIDE}
            onClick={() => setOpen("contact")}
          >
            {t.business.contact}
          </Button>
        )}
      </div>
      {requestCount > 0 && (
        <button
          type="button"
          onClick={() => setOpen("requests")}
          className="flex h-13 items-center gap-3 rounded-xl border border-line px-4 text-sm font-semibold transition-colors duration-150 hover:bg-surface"
        >
          {t.profile.requests}
          <span className="rounded-full bg-badge px-2 py-0.5 text-xs text-white">
            {requestCount}
          </span>
          <ChevronRight className="ml-auto size-5" aria-hidden="true" />
        </button>
      )}

      {(open === "share" || open === "qr") && (
        <ShareDialog
          id={id}
          username={username}
          qrOnly={open === "qr"}
          onClose={close}
        />
      )}
      {open === "contact" && business && (
        <ContactDialog business={business} onClose={close} />
      )}
      {open === "logout" && <LogoutDialog onClose={close} />}
      {open === "switch" && <SwitchDialog onClose={close} />}
      {(open === "followers" ||
        open === "following" ||
        open === "requests" ||
        open === "blocked") && (
        <PeopleDialog kind={open} profile={profile} onClose={close} />
      )}
      {open === "links" && (
        <Dialog open onOpenChange={(value) => !value && close()}>
          <DialogContent title={t.profile.links} className={SMALL_DIALOG}>
            <div className="flex flex-col p-4">
              {profile.links.map((link) => (
                <ExternalLink key={link} href={link} />
              ))}
            </div>
          </DialogContent>
        </Dialog>
      )}
      {open === "block" && (
        <ConfirmDialog
          title={
            blocked
              ? t.profile.unblockTitle(username)
              : t.profile.blockTitle(username)
          }
          text={blocked ? t.profile.unblockHint : t.profile.blockHint}
          action={blocked ? t.profile.unblock : t.profile.block}
          danger={!blocked}
          pending={restrict.isPending}
          onConfirm={() =>
            restrict.mutate({ id, blocked: !blocked }, { onSuccess: close })
          }
          onClose={close}
        />
      )}
    </header>
  );
}

function ProfilePhoto({ profile }: { profile: Profile }) {
  const t = useT();
  const label = useRingLabel();
  const { id, username, isOwner, ring = null, liveId } = profile;
  const photo = (
    <RingAvatar
      name={username}
      mediaId={profile.avatarMediaId}
      ring={ring}
      className="size-19.25 text-3xl md:size-37.5 md:text-6xl"
      width="p-0.5 md:p-1"
    />
  );
  // Эфири зинда аз Story пештар меистад (015-AC6).
  if (liveId)
    return (
      <SafeLink
        href={`/live/${liveId}`}
        aria-label={t.live.watch(username)}
        className="relative block shrink-0 rounded-full p-1 ring-3 ring-badge"
      >
        {photo}
        <LiveBadge className="absolute -bottom-2 left-1/2 -translate-x-1/2" />
      </SafeLink>
    );
  // Бо ҳалқа акс Story-ро мекушояд. Худи акс дар «Таҳрири профил» низ иваз мешавад.
  if (ring)
    return (
      <button
        type="button"
        aria-label={label(username, ring, isOwner)}
        className="shrink-0 rounded-full"
        onClick={() => openViewer({ kind: "account", id })}
      >
        {photo}
      </button>
    );
  if (!isOwner) return photo;
  return (
    <AvatarMenu profile={profile}>
      {(pending) => (
        <button
          type="button"
          aria-label={t.profile.changePhoto}
          aria-busy={pending}
          className="group relative shrink-0 overflow-hidden rounded-full"
        >
          {photo}
          <span
            className={`absolute inset-0 flex items-center justify-center bg-black/45 text-white transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100 ${pending ? "opacity-100" : "opacity-0"}`}
          >
            {pending ? (
              <LoaderCircle
                className="size-8 animate-spin"
                aria-hidden="true"
              />
            ) : (
              <Camera className="size-8" aria-hidden="true" />
            )}
          </span>
        </button>
      )}
    </AvatarMenu>
  );
}

// Дар телефон рақам дар боло ва ном дар зер, дар компютер дар як сатр (DESIGN-TZ, боби 10).
function Stats({
  profile: { counts, canView },
  onOpen,
}: {
  profile: Profile;
  onOpen: (kind: "followers" | "following") => void;
}) {
  const t = useT();
  const { locale } = useLocale();
  if (!counts) return null;
  const item =
    "flex min-h-11 flex-col justify-center text-left md:min-h-0 md:flex-row md:gap-1";
  const content = (kind: keyof typeof counts): ReactNode => (
    <>
      <span className="font-semibold max-md:text-base max-md:leading-5 max-md:font-bold">
        {formatCount(counts[kind], locale)}
      </span>
      <span className="max-md:text-[13px] max-md:leading-4.5">
        {t.profile[kind](counts[kind])}
      </span>
    </>
  );
  return (
    <div className="flex justify-between gap-x-2 text-sm whitespace-nowrap max-md:max-w-64 md:justify-start md:gap-x-4">
      <p className={item}>{content("posts")}</p>
      {(["followers", "following"] as const).map((kind) =>
        // Рӯйхатҳои профили пӯшида барои бегона баста аст (R-128).
        canView ? (
          <button
            key={kind}
            type="button"
            className={`${item} rounded hover:opacity-70`}
            onClick={() => onOpen(kind)}
          >
            {content(kind)}
          </button>
        ) : (
          <p key={kind} className={item}>
            {content(kind)}
          </p>
        ),
      )}
    </div>
  );
}

function About({
  profile: { bio, links },
  onLinks,
}: {
  profile: Profile;
  onLinks: () => void;
}) {
  const t = useT();
  if (!bio && !links.length) return null;
  return (
    <div className="flex flex-col items-start gap-1 text-sm">
      {bio && (
        <p className="max-w-full break-words whitespace-pre-line">{bio}</p>
      )}
      {links.length === 1 && <ExternalLink href={links[0]} />}
      {links.length > 1 && (
        <button
          type="button"
          onClick={onLinks}
          className="flex min-h-6 max-w-full items-center gap-1.5 text-left font-semibold hover:underline"
        >
          <Link2 className="size-4 shrink-0" aria-hidden="true" />
          <span className="break-all">
            {t.profile.moreLinks(linkLabel(links[0]), links.length - 1)}
          </span>
        </button>
      )}
    </div>
  );
}

const ExternalLink = ({ href }: { href: string }) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer nofollow"
    className="flex min-h-6 max-w-full items-center gap-1.5 text-sm font-semibold hover:underline"
  >
    <Link2 className="size-4 shrink-0" aria-hidden="true" />
    <span className="break-all">{linkLabel(href)}</span>
  </a>
);
