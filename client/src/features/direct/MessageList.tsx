"use client";

import { useQueryClient } from "@tanstack/react-query";
import { ChevronDown, LoaderCircle } from "lucide-react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useMe } from "@/features/auth/session";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { SafeLink } from "@/shared/ui/SafeLink";
import { loadOlder, type ChatData, type Message } from "./api";
import { useTyping } from "./live";
import { EventRow, MessageRow, PendingRow } from "./MessageRow";
import { useOutbox } from "./outbox";
import {
  ChatAvatar,
  PersonAvatar,
  useChatName,
  useMessageTime,
  usePersonName,
} from "./people";
import { seenBy } from "./SeenDialog";

const GAP = 60 * 60_000; // вақт миёни паёмҳо баъди як соат хомӯшӣ
const NEAR = 120;

export function MessageList({
  data,
  target,
  onJump,
  onReply,
  onEdit,
}: {
  data: ChatData;
  target: { seq: number; turn: number } | null;
  onJump: (seq: number) => void;
  onReply: (message: Message) => void;
  onEdit: (message: Message) => void;
}) {
  const t = useT();
  const me = useMe();
  const client = useQueryClient();
  const nameOf = usePersonName();
  const timeOf = useMessageTime();
  const { chat, messages, nextCursor } = data;
  const typing = useTyping((state) => state.chats[chat.id]);
  const outbox = useOutbox((state) => state.items);
  const pending = outbox.filter((item) => item.conversationId === chat.id);

  const box = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);
  const [away, setAway] = useState(false);
  // Мавқеи скрол пеш аз иловаи паёмҳои кӯҳна.
  const before = useRef<{ first: number; height: number } | null>(null);
  const toEnd = useCallback(() => {
    const element = box.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, []);

  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const older = async () => {
    if (loading || !nextCursor) return;
    setLoading(true);
    setFailed(false);
    before.current = {
      first: messages[0]?.seq ?? 0,
      height: box.current!.scrollHeight,
    };
    try {
      await loadOlder(client, chat.id);
    } catch {
      before.current = null;
      setFailed(true);
    }
    setLoading(false);
  };
  const first = messages[0]?.seq ?? 0;
  useLayoutEffect(() => {
    const element = box.current;
    const saved = before.current;
    if (!element || !saved || first >= saved.first) return;
    element.scrollTop += element.scrollHeight - saved.height;
    before.current = null;
  }, [first]);

  // Паёми худам ҳамеша ба поён мебарад, паёми дигар танҳо агар хонанда дар поён бошад.
  const lastKey = pending.at(-1)?.key;
  useLayoutEffect(() => {
    if (lastKey) atEnd.current = true;
  }, [lastKey]);
  useLayoutEffect(() => {
    if (atEnd.current) toEnd();
  }, [messages, pending.length, typing, toEnd]);
  // Акс, корт ва баландии майдони матн дертар иваз мешаванд.
  useEffect(() => {
    const observer = new ResizeObserver(() => atEnd.current && toEnd());
    observer.observe(inner.current!);
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, [toEnd]);

  const [lit, setLit] = useState<number | null>(null);
  const reached = useRef(0);
  useEffect(() => {
    if (!target || reached.current === target.turn) return;
    const element = box.current?.querySelector<HTMLElement>(
      `[data-seq="${target.seq}"]`,
    );
    if (!element) return; // паём ҳанӯз кашида нашудааст: баъди messages боз меоем
    reached.current = target.turn;
    atEnd.current = false;
    element.scrollIntoView({ block: "center" });
    setLit(target.seq);
  }, [target, messages]);
  useEffect(() => {
    if (lit === null) return;
    const timer = setTimeout(() => setLit(null), 1800);
    return () => clearTimeout(timer);
  }, [lit]);

  const { other, group } = chat;
  const name = useChatName()(chat);
  const typist =
    other ?? group?.members.find((member) => member.id === typing) ?? null;
  const lastOwn = messages.findLast(
    (m) => m.senderId === me.id && !m.event,
  )?.id;
  const state = (message: Message) => {
    if (group?.isChannel) return t.direct.states.sent;
    if (group) {
      const { seen, waiting } = seenBy(group, message, me.id);
      if (!seen.length) return t.direct.states.sent;
      return waiting.length
        ? t.groups.seenBy(seen.map(nameOf).join(", "))
        : t.groups.seenAll;
    }
    return message.seq <= (chat.otherSeenSeq ?? 0)
      ? t.direct.states.seen
      : message.seq <= (chat.otherDeliveredSeq ?? 0)
        ? t.direct.states.delivered
        : t.direct.states.sent;
  };
  return (
    <div className="relative isolate min-h-0 flex-1">
      {/* Акси худам зери қабати ранги чат: матн дар ҳар ду намуд хоно аст (R-174). */}
      {chat.wallpaperId && (
        <>
          <img
            src={`/api/media/${chat.wallpaperId}`}
            alt=""
            className="absolute inset-0 -z-20 size-full object-cover"
          />
          <span className="absolute inset-0 -z-10 bg-bg/80" />
        </>
      )}
      <div
        ref={box}
        tabIndex={0}
        role="log"
        aria-label={t.direct.openChat(name)}
        className="h-full overflow-x-hidden overflow-y-auto -outline-offset-2 [overflow-anchor:none]"
        onScroll={(event) => {
          const { scrollTop, scrollHeight, clientHeight } = event.currentTarget;
          const left = scrollHeight - scrollTop - clientHeight;
          atEnd.current = left < NEAR;
          setAway(left > 400);
          if (scrollTop < 300 && !failed) older();
        }}
      >
        <div
          ref={inner}
          className="flex min-h-full flex-col justify-end px-3 pt-4 pb-3 md:px-4"
        >
          {nextCursor ? (
            <div className="flex h-14 items-center justify-center">
              {loading ? (
                <LoaderCircle
                  role="status"
                  aria-label={t.posts.loading}
                  className="size-6 animate-spin text-muted"
                />
              ) : (
                <Button variant="ghost" onClick={older}>
                  {failed ? t.common.retry : t.direct.older}
                </Button>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1 pt-4 pb-6 text-center">
              <ChatAvatar chat={chat} className="mb-2 size-24 text-4xl" />
              <p className="max-w-full px-4 text-xl font-semibold break-words">
                {name}
              </p>
              {group && (
                <p className="text-sm text-muted">
                  {group.isChannel
                    ? t.channels.subscribers(group.memberCount ?? 0)
                    : t.groups.count(group.members.length)}
                </p>
              )}
              {other && !other.deleted && (
                <>
                  <p className="text-sm text-muted">
                    {other.username} · Instagram
                  </p>
                  <Button asChild variant="secondary" className="mt-3">
                    <SafeLink href={`/${other.username}`}>
                      {t.direct.viewProfile}
                    </SafeLink>
                  </Button>
                </>
              )}
            </div>
          )}
          {messages.map((message, index) => {
            const previous = messages[index - 1];
            const next = messages[index + 1];
            const gap = (a?: Message, b?: Message) =>
              !a ||
              !b ||
              new Date(b.createdAt).getTime() -
                new Date(a.createdAt).getTime() >
                GAP;
            const starts = gap(previous, message);
            return (
              <div key={message.id} data-seq={message.seq}>
                {starts && (
                  <time
                    dateTime={message.createdAt}
                    className="block py-4 text-center text-xs text-muted"
                  >
                    {timeOf(message.createdAt)}
                  </time>
                )}
                {message.event ? (
                  <EventRow message={message} />
                ) : (
                  <MessageRow
                    chat={chat}
                    message={message}
                    isFirst={
                      starts ||
                      previous?.senderId !== message.senderId ||
                      Boolean(previous.event)
                    }
                    isLast={
                      gap(message, next) ||
                      next?.senderId !== message.senderId ||
                      Boolean(next.event)
                    }
                    lit={lit === message.seq}
                    state={message.id === lastOwn ? state(message) : null}
                    onJump={onJump}
                    onReply={onReply}
                    onEdit={onEdit}
                  />
                )}
              </div>
            );
          })}
          {pending.map((item) => (
            <PendingRow key={item.key} item={item} />
          ))}
          {typing && (
            <div className="mt-2 flex items-end gap-2">
              {typist && (
                <PersonAvatar person={typist} className="size-7 text-xs" />
              )}
              <span
                role="status"
                aria-label={
                  group && typist
                    ? t.groups.typing(nameOf(typist))
                    : t.direct.typing
                }
                className="flex h-9 items-center gap-1 rounded-[18px] bg-secondary px-3.5"
              >
                {[0, 150, 300].map((delay) => (
                  <span
                    key={delay}
                    style={{ animationDelay: `${delay}ms` }}
                    className="size-1.5 animate-bounce rounded-full bg-muted motion-reduce:animate-none"
                  />
                ))}
              </span>
            </div>
          )}
        </div>
      </div>
      {away && (
        <Button
          variant="secondary"
          size="icon"
          aria-label={t.direct.toEnd}
          className="absolute right-4 bottom-3 border border-line bg-popover shadow-lg"
          onClick={() => {
            atEnd.current = true;
            toEnd();
          }}
        >
          <ChevronDown aria-hidden="true" />
        </Button>
      )}
    </div>
  );
}
