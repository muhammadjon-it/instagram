"use client";

import { cn } from "cn";
import { formatAgo, formatDate, formatDateTime } from "@/shared/i18n/dates";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { useMe } from "@/features/auth/session";
import type { Content, Person, Presence } from "./api";

// Ном дар сарлавҳа ва рӯйхат мисли Instagram: аввал номи пурра.
export function usePersonName() {
  const t = useT();
  return (person: Person) =>
    person.deleted
      ? t.settings.deletedUser
      : person.displayName || person.username;
}

export function PersonAvatar({
  person,
  online = false,
  className,
}: {
  person: Person;
  online?: boolean;
  className?: string;
}) {
  return (
    <span className="relative inline-flex shrink-0">
      <Avatar
        name={person.deleted ? "?" : person.username}
        mediaId={person.deleted ? null : person.avatarMediaId}
        className={className}
      />
      {online && (
        <span
          aria-hidden="true"
          className="absolute right-0 bottom-0 size-[28%] max-h-4 min-h-2.5 max-w-4 min-w-2.5 rounded-full border-2 border-bg bg-[#1cd14f]"
        />
      )}
    </span>
  );
}

export function usePresenceText() {
  const t = useT();
  const { locale } = useLocale();
  const { timeZone } = useMe();
  return (presence: Presence) => {
    if (!presence) return null;
    if (presence.online) return t.direct.activeNow;
    const { lastActiveAt } = presence;
    if (!lastActiveAt) return null;
    const date = new Date(lastActiveAt);
    // Дертар аз 7 рӯз formatAgo сана медиҳад, «пеш» ба он намечаспад.
    if (Date.now() - date.getTime() >= 7 * 86_400_000) return null;
    return t.direct.activeAgo(
      formatAgo(
        date,
        locale,
        new Date(Math.max(Date.now(), date.getTime() + 60_000)),
        timeZone,
      ),
    );
  };
}

export function useSnippet() {
  const t = useT();
  const me = useMe();
  return (message: {
    senderId: string;
    content: Content;
    body: string | null;
  }) => {
    const text =
      // Ҷавоб ба Story: матни он аз калимаи «Story» фаҳмотар аст.
      (message.content === "TEXT" || message.content === "STORY") &&
      message.body
        ? message.body
        : t.direct.content[message.content];
    return message.senderId === me.id ? t.direct.youSent(text) : text;
  };
}

// Вақт миёни паёмҳо: имрӯз танҳо соат, рӯзи дигар сана бо соат.
export function useMessageTime() {
  const { locale } = useLocale();
  const { timeZone } = useMe();
  return (iso: string) => {
    const date = new Date(iso);
    const full = formatDateTime(date, locale, timeZone);
    const today =
      formatDate(date, locale, timeZone) ===
      formatDate(new Date(), locale, timeZone);
    return today ? full.slice(-5) : full;
  };
}

export const UnreadDot = ({ className }: { className?: string }) => {
  const t = useT();
  return (
    <span
      role="img"
      aria-label={t.direct.unread}
      className={cn("size-2 shrink-0 rounded-full bg-primary", className)}
    />
  );
};
