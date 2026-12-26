"use client";

import { SquarePen, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useUnread } from "@/features/auth/session";
import { useMedia } from "@/features/reels/useMedia";
import { ExpandIcon, MessagesIcon } from "@/features/shell/NavIcons";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { SafeLink } from "@/shared/ui/SafeLink";
import { useChats } from "./api";
import { Rows } from "./ChatList";
import { ChatView } from "./ChatView";
import { NewMessage } from "./NewMessage";
import { openNewMessage } from "./newMessageStore";
import { ChatAvatar } from "./people";

const WIDE = "(min-width: 75rem)";
const SHOWN = 3;
// Ин саҳифаҳо чат, эфир ё камераи худро доранд.
const HIDDEN = /^\/(direct|live|create)(\/|$)/;
const REELS = /^\/reels(\/|$)/;

// Капсулаи «Паёмҳо» дар кунҷи рости поёни компютер ва равзанаи хурди он (design/instagram-spec.md).
export function MessagesDock() {
  const wide = useMedia(WIDE);
  // Дар Reels видео баландии экранро мегирад: дар экрани қариб мураббаъ капсула тугмаҳои онро мепӯшад.
  const roomy = useMedia("(min-aspect-ratio: 3/2)");
  const pathname = usePathname();
  // null: пӯшида, "": рӯйхат, дигар: id-и чат. Ҳангоми гузариш миёни саҳифаҳо равзана кушода мемонад.
  const [open, setOpen] = useState<string | null>(null);
  if (!wide || HIDDEN.test(pathname) || (!roomy && REELS.test(pathname)))
    return null;
  return open === null ? (
    <Pill onOpen={() => setOpen("")} />
  ) : (
    <Panel chatId={open} onChat={setOpen} onClose={() => setOpen(null)} />
  );
}

const Count = ({ value, className }: { value: number; className: string }) => (
  <span
    aria-hidden="true"
    className={`min-w-4.5 rounded-full bg-badge px-1 text-center text-[11px] leading-4.5 font-normal text-white ${className}`}
  >
    {value > 99 ? "99+" : value}
  </span>
);

function Pill({ onOpen }: { onOpen: () => void }) {
  const t = useT();
  const unread = useUnread()?.messages ?? 0;
  const chats = useChats("chats").data?.pages[0].conversations ?? [];
  // Аввал онҳое, ки паёми нохонда доранд, бе онҳо охиринҳо.
  const fresh = chats.filter((chat) => chat.unread > 0);
  const faces = (fresh.length ? fresh : chats).slice(0, SHOWN);
  return (
    <button
      type="button"
      data-messages-dock
      aria-haspopup="dialog"
      onClick={onOpen}
      className="fixed right-8 bottom-8 z-40 flex h-14 [body:has([data-covers-dock])_&]:hidden min-w-62.5 items-center gap-3 rounded-full border border-line bg-popover pr-4.5 pl-4 text-ink shadow-[0_4px_16px_rgb(0_0_0/0.16)] hover:bg-surface"
    >
      <span className="relative">
        <MessagesIcon />
        {unread > 0 && (
          <Count value={unread} className="absolute top-2.5 left-3" />
        )}
      </span>
      <span className="font-bold">{t.direct.title}</span>
      {unread > 0 && <span className="sr-only">{t.shell.unread(unread)}</span>}
      <span aria-hidden="true" className="ml-auto flex pl-3 -space-x-1.5">
        {faces.map((chat) => (
          <ChatAvatar key={chat.id} chat={chat} className="size-6 text-xs" />
        ))}
      </span>
    </button>
  );
}

function Panel({
  chatId,
  onChat,
  onClose,
}: {
  chatId: string;
  onChat: (id: string) => void;
  onClose: () => void;
}) {
  const t = useT();
  const unread = useUnread()?.messages ?? 0;
  const panel = useRef<HTMLDivElement>(null);
  // Кушодан ва гузариш миёни рӯйхат ва чат: клавиатура дар дохили равзана мемонад. Баъди пӯшидан ба капсула бармегардад.
  useEffect(() => {
    panel.current?.focus();
  }, [chatId]);
  useEffect(
    () => () => {
      requestAnimationFrame(() =>
        document
          .querySelector<HTMLElement>("[data-messages-dock]")
          ?.focus({ preventScroll: true }),
      );
    },
    [],
  );
  return (
    <div
      ref={panel}
      role="dialog"
      aria-label={t.direct.title}
      tabIndex={-1}
      onKeyDown={(event) => {
        // Равзана ва менюҳои болои он Esc-и худро доранд.
        if (
          event.key === "Escape" &&
          !event.defaultPrevented &&
          event.currentTarget.contains(event.target as Node)
        )
          onClose();
      }}
      className="fixed right-5.5 bottom-5.5 z-40 flex [body:has([data-covers-dock])_&]:hidden h-[min(520px,calc(100dvh-44px))] w-90 flex-col overflow-hidden rounded-2xl border border-line bg-popover text-ink shadow-[0_4px_24px_rgb(0_0_0/0.2)] outline-none [--bg:var(--popover)]"
    >
      {chatId ? (
        <ChatView
          key={chatId}
          id={chatId}
          mini={{ onBack: () => onChat(""), onClose }}
        />
      ) : (
        <>
          <header className="flex h-14 shrink-0 items-center border-b border-line pr-1.5 pl-3">
            <h2 className="font-bold">{t.direct.title}</h2>
            {unread > 0 && (
              <>
                <Count value={unread} className="ml-2" />
                <span className="sr-only">{t.shell.unread(unread)}</span>
              </>
            )}
            <Button
              asChild
              variant="ghost"
              size="icon"
              className="ml-auto size-10"
            >
              <SafeLink
                href="/direct"
                aria-label={t.direct.expand}
                onClick={onClose}
              >
                <ExpandIcon />
              </SafeLink>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="size-10"
              aria-label={t.common.close}
              onClick={onClose}
            >
              <X aria-hidden="true" />
            </Button>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto pt-1 pb-18">
            <Rows folder="chats" onOpen={onChat} />
          </div>
          <button
            type="button"
            aria-label={t.direct.newMessage}
            onClick={openNewMessage}
            className="absolute right-3 bottom-3 flex size-14 items-center justify-center rounded-full border border-line bg-popover shadow-md hover:bg-surface"
          >
            <SquarePen className="size-6" aria-hidden="true" />
          </button>
        </>
      )}
      <NewMessage onOpen={onChat} />
    </div>
  );
}
