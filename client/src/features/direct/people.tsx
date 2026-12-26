"use client";

import { cn } from "cn";
import { formatAgo, formatDate, formatDateTime } from "@/shared/i18n/dates";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { useMe } from "@/features/auth/session";
import { clock } from "@/features/calls/clock";
import type { Chat, ChatEvent, Content, Person, Presence } from "./api";

// Ном дар сарлавҳа ва рӯйхат мисли Instagram: аввал номи пурра.
export function usePersonName() {
  const t = useT();
  return (person: Person) =>
    person.deleted
      ? t.settings.deletedUser
      : person.displayName || person.username;
}

// Номи чат: ҳамсуҳбат, ё номи гурӯҳ, ё номи иштирокчиён (014-AC2).
export function useChatName() {
  const t = useT();
  const me = useMe();
  const nameOf = usePersonName();
  return ({ other, group }: Pick<Chat, "other" | "group">) => {
    if (other) return nameOf(other);
    if (group?.title) return group.title;
    const names = (group?.members ?? [])
      .filter((member) => member.id !== me.id)
      .map(nameOf);
    return names.join(", ") || t.groups.group;
  };
}

// Акси гурӯҳ, ва бе он ду иштирокчӣ мисли Instagram.
export function ChatAvatar({
  chat,
  online,
  className,
}: {
  chat: Pick<Chat, "other" | "group">;
  online?: boolean;
  className?: string;
}) {
  const me = useMe();
  const name = useChatName()(chat);
  const { other, group } = chat;
  if (other)
    return (
      <PersonAvatar person={other} online={online} className={className} />
    );
  const people = (group?.members ?? [])
    .filter((member) => member.id !== me.id)
    .slice(0, 2);
  if (group?.avatarMediaId || people.length < 2)
    return (
      <Avatar
        name={name}
        mediaId={group?.avatarMediaId}
        className={className}
      />
    );
  return (
    <span
      aria-hidden="true"
      className={cn("relative inline-block size-11 shrink-0", className)}
    >
      <PersonAvatar
        person={people[1]}
        className="absolute top-0 right-0 size-[68%] text-[0.7em]"
      />
      <PersonAvatar
        person={people[0]}
        className="absolute bottom-0 left-0 box-content size-[68%] border-2 border-bg text-[0.7em]"
      />
    </span>
  );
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

// Матни сатри хурд: гурӯҳ ё занг (014-AC11, 014-AC14).
export function useEventText() {
  const t = useT();
  const me = useMe();
  const nameOf = usePersonName();
  const who = (person: Person) =>
    person.id === me.id ? t.groups.you : nameOf(person);
  return (event: ChatEvent, sender: Person) => {
    const words = t.groups.events;
    if (event.kind === "call") {
      const rows = t.calls.rows;
      const kind = event.video ? rows.video : rows.audio;
      if (event.status === "ENDED")
        return rows.ended(kind, clock(event.durationMs ?? 0));
      if (event.status === "DECLINED") return rows.declined(kind);
      return sender.id === me.id ? rows.noAnswer(kind) : rows.missed(kind);
    }
    if (event.kind === "channel")
      return t.channels.created(who(sender), event.title ?? "");
    const cards = t.chatCards.events;
    if (event.kind === "planCanceled")
      return cards.planCanceled(who(sender), event.title ?? "");
    if (event.kind === "vanishOn" || event.kind === "vanishOff")
      return cards[event.kind](who(sender));
    const whom = event.targets.map(who).join(", ");
    if (event.kind === "added") return words.added(who(sender), whom);
    if (event.kind === "removed") return words.removed(who(sender), whom);
    if (event.kind === "renamed")
      return event.title
        ? words.renamed(who(sender), event.title)
        : words.unnamed(who(sender));
    return words[event.kind](who(sender));
  };
}

export function useSnippet() {
  const t = useT();
  const me = useMe();
  const nameOf = usePersonName();
  const eventText = useEventText();
  // inGroup: пеши матн номи фиристанда меояд (014-AC8).
  return (
    message: {
      senderId: string;
      sender: Person;
      content: Content;
      body: string | null;
      event: ChatEvent | null;
    },
    inGroup = false,
  ) => {
    if (message.event) return eventText(message.event, message.sender);
    const text =
      // Ҷавоб ба Story: матни он аз калимаи «Story» фаҳмотар аст.
      (message.content === "TEXT" || message.content === "STORY") &&
      message.body
        ? message.body
        : t.direct.content[message.content];
    if (message.senderId === me.id) return t.direct.youSent(text);
    return inGroup ? `${nameOf(message.sender)}: ${text}` : text;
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
