"use client";

import { useQueryClient } from "@tanstack/react-query";
import { cn } from "cn";
import { ArrowLeft, Info } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useFail } from "@/features/interactions/api";
import { ConfirmDialog } from "@/features/profile/ConfirmDialog";
import { LoadError } from "@/features/profile/LoadError";
import { useRestrict } from "@/features/profile/useProfile";
import type { ApiError } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { SafeLink } from "@/shared/ui/SafeLink";
import {
  loadAround,
  refreshChats,
  seeChat,
  useAccept,
  useChat,
  useDeleteChat,
  type Chat,
  type ChatData,
  type Message,
} from "./api";
import { ChatInfo } from "./ChatInfo";
import { ChatSkeleton } from "./ChatSkeleton";
import { Composer } from "./Composer";
import { useTyping, watchChat } from "./live";
import { MessageList } from "./MessageList";
import { PersonAvatar, usePersonName, usePresenceText } from "./people";

export function ChatView({ id }: { id: string }) {
  const t = useT();
  const { data, error, isFetching, refetch } = useChat(id);
  if (data) return <OpenChat id={id} data={data} />;
  if (!error) return <ChatSkeleton />;
  // Чати бегона ва чати набуда як хел ҷавоб мегиранд (009-AC35).
  if (error.status === 403 || error.status === 404)
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-6 text-center">
        <p role="alert">{t.direct.gone}</p>
        <Button asChild variant="secondary" size="profile">
          <SafeLink href="/direct">{t.common.back}</SafeLink>
        </Button>
      </div>
    );
  return (
    <LoadError error={error} pending={isFetching} onRetry={() => refetch()} />
  );
}

// Экрани намоён: ҳам Seen ва ҳам «ин чат кушода аст» танҳо дар ҳамин вақт мераванд.
function useVisible() {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const change = () => setVisible(document.visibilityState === "visible");
    change();
    document.addEventListener("visibilitychange", change);
    return () => document.removeEventListener("visibilitychange", change);
  }, []);
  return visible;
}

function OpenChat({ id, data }: { id: string; data: ChatData }) {
  const t = useT();
  const client = useQueryClient();
  const fail = useFail();
  const visible = useVisible();
  const [info, setInfo] = useState(false);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [editing, setEditing] = useState<Message | null>(null);
  const [target, setTarget] = useState<{ seq: number; turn: number } | null>(
    null,
  );
  const { chat, messages } = data;

  useEffect(() => {
    watchChat(visible ? id : null);
    return () => watchChat(null);
  }, [id, visible]);

  const lastSeq = messages.at(-1)?.seq ?? 0;
  const { unread, folder } = chat;
  useEffect(() => {
    if (visible && unread > 0 && folder === "CHATS")
      seeChat(client, id).catch(() => {});
  }, [client, id, visible, unread, folder, lastSeq]);

  // Паёми аслӣ ё паёми ёфтшуда метавонад ҳанӯз бор нашуда бошад.
  const first = messages[0]?.seq ?? 0;
  const jump = async (seq: number) => {
    try {
      if (seq < first) await loadAround(client, id, seq);
      setTarget({ seq, turn: Date.now() });
    } catch (error) {
      fail(error as ApiError);
    }
  };
  const wanted = Number(useSearchParams().get("m"));
  const asked = useRef(0);
  useEffect(() => {
    if (!wanted || asked.current === wanted) return;
    asked.current = wanted;
    jump(wanted);
  });

  // Паёми таҳриршаванда ё асли ҷавоб бозпас гирифта шуд.
  const alive = (message: Message | null) =>
    message && messages.some((row) => row.id === message.id) ? message : null;
  return (
    <div className="flex h-full min-h-0">
      <section
        className={cn(
          "flex min-w-0 flex-1 flex-col",
          info && "max-desktop:hidden",
        )}
      >
        <Header chat={chat} info={info} onInfo={() => setInfo(!info)} />
        <MessageList
          data={data}
          target={target}
          onJump={jump}
          onReply={(message) => {
            setEditing(null);
            setReplyTo(message);
          }}
          onEdit={(message) => {
            setReplyTo(null);
            setEditing(message);
          }}
        />
        {chat.pending ? (
          <RequestBar chat={chat} />
        ) : chat.canSend ? (
          <Composer
            chat={chat}
            replyTo={alive(replyTo)}
            editing={alive(editing)}
            onDone={() => {
              setReplyTo(null);
              setEditing(null);
            }}
          />
        ) : (
          <p className="shrink-0 border-t border-line p-5 text-center text-sm text-muted">
            {t.direct.closed}
          </p>
        )}
      </section>
      {info && <ChatInfo data={data} onClose={() => setInfo(false)} />}
    </div>
  );
}

function Header({
  chat,
  info,
  onInfo,
}: {
  chat: Chat;
  info: boolean;
  onInfo: () => void;
}) {
  const t = useT();
  const nameOf = usePersonName();
  const presence = usePresenceText()(chat.presence);
  const typing = useTyping((state) => state.chats[chat.id]);
  const { other } = chat;
  const name = nameOf(other);
  const person = (
    <>
      <PersonAvatar person={other} online={chat.presence?.online} />
      <span className="min-w-0">
        <span className="block truncate font-semibold">{name}</span>
        <span className="block truncate text-xs text-muted" aria-live="polite">
          {typing
            ? t.direct.typing
            : (presence ?? (other.deleted ? null : other.username))}
        </span>
      </span>
    </>
  );
  const style = "flex min-w-0 flex-1 items-center gap-3 rounded-lg";
  return (
    <header className="flex h-15 shrink-0 items-center gap-1 border-b border-line px-1 md:h-19 md:px-4">
      <Button asChild variant="ghost" size="icon" className="md:hidden">
        <SafeLink
          href={chat.folder === "REQUESTS" ? "/direct/requests" : "/direct"}
          aria-label={t.common.back}
        >
          <ArrowLeft aria-hidden="true" />
        </SafeLink>
      </Button>
      <h1 className="sr-only">{t.direct.openChat(name)}</h1>
      {other.deleted ? (
        <div className={style}>{person}</div>
      ) : (
        <SafeLink href={`/${other.username}`} className={style}>
          {person}
        </SafeLink>
      )}
      <Button
        variant="ghost"
        size="icon"
        aria-label={t.direct.info.open}
        aria-expanded={info}
        onClick={onInfo}
      >
        <Info
          aria-hidden="true"
          className={cn(
            "size-6",
            info && "fill-ink text-ink [&>path]:stroke-bg",
          )}
        />
      </Button>
    </header>
  );
}

// Дархост: то Accept хондан Seen намефиристад ва ҷавоб нест (009-AC6).
function RequestBar({ chat }: { chat: Chat }) {
  const t = useT();
  const router = useRouter();
  const client = useQueryClient();
  const name = usePersonName()(chat.other);
  const accept = useAccept(chat.id);
  const restrict = useRestrict();
  const [asking, setAsking] = useState<"block" | "delete" | null>(null);
  const leave = () => router.replace("/direct/requests");
  const remove = useDeleteChat(chat.id, leave);
  const close = () => setAsking(null);
  return (
    <div className="flex shrink-0 flex-col items-center gap-1 border-t border-line p-4 text-center text-sm">
      <p className="font-semibold">{t.direct.request(name)}</p>
      <p className="max-w-120 text-xs text-muted">{t.direct.requestHint}</p>
      <div className="mt-2 flex w-full max-w-120 divide-x divide-line *:min-h-11 *:flex-1">
        <Button
          variant="ghost"
          className="rounded-none text-danger-ink"
          onClick={() => setAsking("block")}
        >
          {t.direct.block}
        </Button>
        <Button
          variant="ghost"
          className="rounded-none text-danger-ink"
          onClick={() => setAsking("delete")}
        >
          {t.direct.delete}
        </Button>
        <Button
          variant="ghost"
          className="rounded-none"
          pending={accept.isPending}
          onClick={() => accept.mutate()}
        >
          {t.direct.accept}
        </Button>
      </div>
      {asking === "delete" && (
        <ConfirmDialog
          title={t.direct.info.deleteTitle}
          text={t.direct.info.deleteHint}
          action={t.direct.delete}
          danger
          pending={remove.isPending}
          onClose={close}
          onConfirm={() => remove.mutate()}
        />
      )}
      {asking === "block" && (
        <ConfirmDialog
          title={t.profile.blockTitle(name)}
          text={t.profile.blockHint}
          action={t.profile.block}
          danger
          pending={restrict.isPending}
          onClose={close}
          onConfirm={() =>
            restrict.mutate(
              { id: chat.other.id, blocked: true },
              {
                onSuccess() {
                  refreshChats(client);
                  leave();
                },
              },
            )
          }
        />
      )}
    </div>
  );
}
