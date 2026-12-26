"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { cn } from "cn";
import { ArrowLeft, Info, Phone, Video, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { startCall } from "@/features/calls/session";
import { useFail } from "@/features/interactions/api";
import { ConfirmDialog } from "@/features/profile/ConfirmDialog";
import { LoadError } from "@/features/profile/LoadError";
import { useRestrict } from "@/features/profile/useProfile";
import { ExpandIcon } from "@/features/shell/NavIcons";
import { api, type ApiError } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { SafeLink } from "@/shared/ui/SafeLink";
import {
  FOLDER_PATHS,
  folderOf,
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
import { PinBar } from "./PinBar";
import {
  ChatAvatar,
  useChatName,
  usePersonName,
  usePresenceText,
} from "./people";
import { ScheduledBar } from "./Scheduled";

// Чат дар равзанаи хурди компютер (MessagesDock.tsx): бозгашт ба рӯйхат ва пӯшидан, бе «Тафсилот».
type Mini = { onBack: () => void; onClose: () => void };

export function ChatView({ id, mini }: { id: string; mini?: Mini }) {
  const t = useT();
  const { data, error, isFetching, refetch } = useChat(id);
  if (data) return <OpenChat id={id} data={data} mini={mini} />;
  if (!error) return <ChatSkeleton />;
  // Чати бегона ва чати набуда як хел ҷавоб мегиранд (009-AC35).
  if (error.status === 403 || error.status === 404)
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-6 text-center">
        <p role="alert">{t.direct.gone}</p>
        {mini ? (
          <Button variant="secondary" size="profile" onClick={mini.onBack}>
            {t.common.back}
          </Button>
        ) : (
          <Button asChild variant="secondary" size="profile">
            <SafeLink href="/direct">{t.common.back}</SafeLink>
          </Button>
        )}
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

function OpenChat({
  id,
  data,
  mini,
}: {
  id: string;
  data: ChatData;
  mini?: Mini;
}) {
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
      {/* Мавзӯи чат рангҳои худро дорад, меню ва рӯйхат мисли барнома мемонанд (013-AC4). */}
      <section
        data-theme={chat.theme?.toLowerCase()}
        className={cn(
          chat.theme && "bg-bg text-ink",
          "flex min-w-0 flex-1 flex-col",
          info && "max-desktop:hidden",
        )}
      >
        <Header
          chat={chat}
          info={info}
          onInfo={() => setInfo(!info)}
          mini={mini}
        />
        <PinBar pins={chat.pins} onJump={jump} />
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
        {chat.vanishing && (
          <p
            role="status"
            className="shrink-0 px-6 py-1 text-center text-xs text-muted"
          >
            {t.chatCards.vanishHint}
          </p>
        )}
        <ScheduledBar chatId={id} />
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
            {chat.group?.isChannel
              ? chat.group.left
                ? t.channels.left
                : t.channels.readOnly
              : chat.group?.left
                ? t.groups.left
                : t.direct.closed}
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
  mini,
}: {
  chat: Chat;
  info: boolean;
  onInfo: () => void;
  mini?: Mini;
}) {
  const t = useT();
  const nameOf = usePersonName();
  const presence = usePresenceText()(chat.presence);
  const typing = useTyping((state) => state.chats[chat.id]);
  const { other, group } = chat;
  const name = useChatName()(chat);
  const typist = group?.members.find((member) => member.id === typing);
  const person = (
    <>
      <ChatAvatar chat={chat} online={chat.presence?.online} />
      <span className="min-w-0">
        <span className="block truncate font-semibold">{name}</span>
        <span className="block truncate text-xs text-muted" aria-live="polite">
          {typing
            ? typist
              ? t.groups.typing(nameOf(typist))
              : t.direct.typing
            : group
              ? t.groups.count(group.members.length)
              : (presence ?? (other?.deleted ? null : other?.username))}
        </span>
      </span>
    </>
  );
  const style = "flex min-w-0 flex-1 items-center gap-3 rounded-lg";
  return (
    <header
      className={cn(
        "flex h-15 shrink-0 items-center gap-1 border-b border-line px-1",
        mini
          ? "gap-0 [&_button]:size-9 [&>a:last-of-type]:size-9"
          : "md:h-19 md:px-4",
      )}
    >
      {mini ? (
        <Button
          variant="ghost"
          size="icon"
          aria-label={t.common.back}
          onClick={mini.onBack}
        >
          <ArrowLeft aria-hidden="true" />
        </Button>
      ) : (
        <Button asChild variant="ghost" size="icon" className="md:hidden">
          <SafeLink
            href={FOLDER_PATHS[folderOf(chat)]}
            aria-label={t.common.back}
          >
            <ArrowLeft aria-hidden="true" />
          </SafeLink>
        </Button>
      )}
      <h1 className="sr-only">{t.direct.openChat(name)}</h1>
      {!other || other.deleted ? (
        <div className={style}>{person}</div>
      ) : (
        <SafeLink href={`/${other.username}`} className={style}>
          {person}
        </SafeLink>
      )}
      {/* Занг танҳо дар чати қабулшудаи дунафара (014-AC12). */}
      {other && chat.canSend && chat.canVoice && chat.folder === "CHATS" && (
        <>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t.calls.audio}
            onClick={() => startCall(chat.id, other, false)}
          >
            <Phone aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t.calls.video}
            onClick={() => startCall(chat.id, other, true)}
          >
            <Video aria-hidden="true" />
          </Button>
        </>
      )}
      {mini ? (
        <>
          <Button asChild variant="ghost" size="icon">
            <SafeLink
              href={`/direct/t/${chat.id}`}
              aria-label={t.direct.expand}
              onClick={mini.onClose}
            >
              <ExpandIcon />
            </SafeLink>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t.common.close}
            onClick={mini.onClose}
          >
            <X aria-hidden="true" />
          </Button>
        </>
      ) : (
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
      )}
    </header>
  );
}

// Дархост: то Accept хондан Seen намефиристад ва ҷавоб нест (009-AC6).
function RequestBar({ chat }: { chat: Chat }) {
  const t = useT();
  const router = useRouter();
  const client = useQueryClient();
  const name = useChatName()(chat);
  const { other } = chat;
  const accept = useAccept(chat.id);
  const restrict = useRestrict();
  const [asking, setAsking] = useState<"block" | "delete" | "leave" | null>(
    null,
  );
  const leave = () => router.replace("/direct/requests");
  const remove = useDeleteChat(chat.id, leave);
  const quit = useMutation({
    mutationFn: () =>
      api(`/groups/${chat.id}/leave`, { method: "POST", body: {} }),
    onSuccess: () => remove.mutate(),
    onError: useFail(),
  });
  const close = () => setAsking(null);
  return (
    <div className="flex shrink-0 flex-col items-center gap-1 border-t border-line p-4 text-center text-sm">
      <p className="max-w-full font-semibold break-words">
        {other ? t.direct.request(name) : t.groups.request(name)}
      </p>
      <p className="max-w-120 text-xs text-muted">
        {other ? t.direct.requestHint : t.groups.requestHint}
      </p>
      <div className="mt-2 flex w-full max-w-120 divide-x divide-line *:min-h-11 *:flex-1">
        {other ? (
          <Button
            variant="ghost"
            className="rounded-none text-danger-ink"
            onClick={() => setAsking("block")}
          >
            {t.direct.block}
          </Button>
        ) : (
          <Button
            variant="ghost"
            className="rounded-none text-danger-ink"
            onClick={() => setAsking("leave")}
          >
            {t.groups.leave}
          </Button>
        )}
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
      {asking === "leave" && (
        <ConfirmDialog
          title={t.groups.leaveTitle}
          text={t.groups.leaveHint}
          action={t.groups.leave}
          danger
          pending={quit.isPending || remove.isPending}
          onClose={close}
          onConfirm={() => quit.mutate()}
        />
      )}
      {asking === "block" && other && (
        <ConfirmDialog
          title={t.profile.blockTitle(name)}
          text={t.profile.blockHint}
          action={t.profile.block}
          danger
          pending={restrict.isPending}
          onClose={close}
          onConfirm={() =>
            restrict.mutate(
              { id: other.id, blocked: true },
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
