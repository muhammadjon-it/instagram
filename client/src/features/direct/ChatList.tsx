"use client";

import { cn } from "cn";
import {
  ArrowLeft,
  BellOff,
  ChevronRight,
  Pin,
  Search,
  SquarePen,
  X,
} from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useMe } from "@/features/auth/session";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { InstantPanel } from "@/features/instants/InstantPanel";
import { NotesRow } from "@/features/notes/NotesRow";
import { formatAgo } from "@/shared/i18n/dates";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { SafeLink } from "@/shared/ui/SafeLink";
import { Skeleton } from "@/shared/ui/skeleton";
import {
  FOLDER_PATHS,
  useChats,
  useChatSearch,
  type Chat,
  type Folder,
} from "./api";
import { ChatOptions } from "./ChatOptions";
import { useTyping } from "./live";
import { openNewMessage } from "./newMessageStore";
import { ChatAvatar, UnreadDot, useChatName, useSnippet } from "./people";

// Қисми чап: дар компютер ҳамеша, дар телефон саҳифаи алоҳида (009-AC37).
export function ChatList() {
  const t = useT();
  const { username } = useMe();
  const pathname = usePathname();
  const folder: Folder =
    (["hidden", "requests", "archived"] as const).find((name) =>
      pathname.startsWith(FOLDER_PATHS[name]),
    ) ?? "chats";
  const inChat = pathname.startsWith("/direct/t/");
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    const value = text.trim();
    const timer = setTimeout(() => setQ(value), value ? 300 : 0);
    return () => clearTimeout(timer);
  }, [text]);
  const searching = q !== "" && text.trim() !== "";
  return (
    <section
      aria-label={t.direct.title}
      className={cn(
        "relative flex min-h-0 w-full flex-col border-line md:w-75 md:shrink-0 md:border-r lg:w-[398px]",
        inChat && "max-md:hidden",
      )}
    >
      {folder !== "chats" ? (
        <header className="flex h-15 shrink-0 items-center gap-2 px-2 md:mt-3">
          <Button asChild variant="ghost" size="icon">
            <SafeLink
              href={
                folder === "hidden" ? FOLDER_PATHS.requests : FOLDER_PATHS.chats
              }
              aria-label={t.common.back}
            >
              <ArrowLeft aria-hidden="true" />
            </SafeLink>
          </Button>
          <h1 className="text-base font-bold">
            {folder === "hidden"
              ? t.direct.hiddenTitle
              : folder === "archived"
                ? t.chatExtras.archiveTitle
                : t.direct.requests}
          </h1>
        </header>
      ) : (
        <>
          <header className="flex h-15 shrink-0 items-center justify-between gap-2 pr-2 pl-4 md:mt-3 lg:pl-6">
            <h1 className="truncate text-xl font-bold">{username}</h1>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t.direct.newMessage}
              onClick={openNewMessage}
            >
              <SquarePen aria-hidden="true" />
            </Button>
          </header>
          <div className="relative mx-4 mb-2 shrink-0">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted"
            />
            <input
              type="search"
              aria-label={t.direct.search}
              placeholder={t.direct.search}
              value={text}
              maxLength={100}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={(event) => event.key === "Escape" && setText("")}
              className="h-10 w-full rounded-full bg-secondary pr-11 pl-10 text-base placeholder:text-muted lg:text-sm [&::-webkit-search-cancel-button]:hidden"
            />
            {text && (
              <button
                type="button"
                aria-label={t.direct.clear}
                onClick={() => setText("")}
                className="absolute top-0 right-0 flex size-10 items-center justify-center text-muted"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </>
      )}
      <div
        className={cn(
          "min-h-0 flex-1 overflow-y-auto pb-2",
          folder === "chats" ? "max-md:pb-44" : "max-md:pb-(--nav)",
        )}
      >
        {searching && folder === "chats" ? (
          <Results q={q} />
        ) : (
          <>
            {folder === "chats" && (
              <>
                <InstantPanel />
                <NotesRow />
              </>
            )}
            <Rows folder={folder} />
          </>
        )}
      </div>
    </section>
  );
}

// onOpen: равзанаи хурд (MessagesDock.tsx), чат дар ҷояш кушода мешавад, бе саҳифаи нав.
export function Rows({
  folder,
  onOpen,
}: {
  folder: Folder;
  onOpen?: (id: string) => void;
}) {
  const t = useT();
  const query = useChats(folder);
  const {
    requestCount: requests = 0,
    hiddenCount = 0,
    archivedCount = 0,
  } = query.data?.pages[0] ?? {};
  const heading = folder === "chats" && !onOpen && (
    <div className="flex min-h-11 items-center justify-between px-4 lg:px-6">
      <h2 className="font-bold">{t.direct.title}</h2>
      {query.data && (
        <SafeLink
          href="/direct/requests"
          className={cn(
            "flex min-h-11 items-center text-sm font-semibold",
            requests ? "text-link" : "text-muted",
          )}
        >
          {requests ? t.direct.requestsCount(requests) : t.direct.requests}
        </SafeLink>
      )}
    </div>
  );
  if (!query.data)
    return (
      <>
        {heading}
        {query.error ? (
          <LoadError
            error={query.error}
            pending={query.isFetching}
            onRetry={() => query.refetch()}
          />
        ) : (
          <RowsLoading />
        )}
      </>
    );
  const chats = query.data.pages.flatMap((page) => page.conversations);
  return (
    <>
      {heading}
      {folder !== "chats" && (
        <p className="px-4 pb-3 text-center text-xs text-muted lg:px-6">
          {folder === "hidden"
            ? t.direct.hiddenHint
            : folder === "archived"
              ? t.chatExtras.archiveHint
              : t.direct.requestsHint}
        </p>
      )}
      {folder === "requests" && hiddenCount > 0 && (
        <SafeLink
          href={FOLDER_PATHS.hidden}
          className="flex min-h-11 items-center justify-between px-4 text-sm font-semibold -outline-offset-2 hover:bg-surface lg:px-6"
        >
          {t.direct.hiddenRequests(hiddenCount)}
          <ChevronRight className="size-5 text-muted" aria-hidden="true" />
        </SafeLink>
      )}
      {folder === "chats" && !onOpen && archivedCount > 0 && (
        <SafeLink
          href={FOLDER_PATHS.archived}
          className="flex min-h-11 items-center justify-between px-4 text-sm font-semibold -outline-offset-2 hover:bg-surface lg:px-6"
        >
          {t.chatExtras.archiveCount(archivedCount)}
          <ChevronRight className="size-5 text-muted" aria-hidden="true" />
        </SafeLink>
      )}
      {chats.length ? (
        <ul>
          {chats.map((chat) => (
            <li key={chat.id} className="group/chat relative">
              <Row chat={chat} onOpen={onOpen} />
              {!onOpen && (
                <span className="absolute top-1/2 right-8 -translate-y-1/2 opacity-0 group-focus-within/chat:opacity-100 group-hover/chat:opacity-100 has-data-[state=open]:opacity-100 pointer-coarse:right-2 pointer-coarse:opacity-100">
                  <ChatOptions chat={chat} />
                </span>
              )}
            </li>
          ))}
        </ul>
      ) : (
        !query.hasNextPage && (
          <div className="px-6 py-16 text-center text-sm">
            <p className="font-semibold">
              {folder === "chats"
                ? t.direct.empty
                : folder === "archived"
                  ? t.chatExtras.archiveEmpty
                  : t.direct.requestsEmpty}
            </p>
            {folder === "chats" && (
              <p className="mt-1 text-muted">{t.direct.emptyHint}</p>
            )}
          </div>
        )
      )}
      <LoadMore query={query} />
    </>
  );
}

export const RowsLoading = () => (
  <div role="status" data-skeleton>
    {[1, 2, 3, 4, 5, 6].map((row) => (
      <div key={row} className="flex h-18 items-center gap-3 px-4 lg:px-6">
        <Skeleton className="size-14 shrink-0 rounded-full" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-3.5 w-36" />
          <Skeleton className="h-3 w-52" />
        </div>
      </div>
    ))}
  </div>
);

const rowClass = (active: boolean) =>
  cn(
    "flex min-h-18 items-center gap-3 px-4 py-2 -outline-offset-2 hover:bg-surface lg:px-6",
    active && "bg-secondary",
  );

function Row({ chat, onOpen }: { chat: Chat; onOpen?: (id: string) => void }) {
  const t = useT();
  const { locale } = useLocale();
  const { timeZone } = useMe();
  const snippet = useSnippet();
  const typing = useTyping((state) => state.chats[chat.id]);
  const active = usePathname() === `/direct/t/${chat.id}`;
  const name = useChatName()(chat);
  const { lastMessage } = chat;
  const unread = chat.unread > 0;
  const content = (
    <>
      <ChatAvatar
        chat={chat}
        online={chat.presence?.online}
        className="size-14 text-xl"
      />
      <span className="min-w-0 flex-1 text-sm pointer-coarse:pr-10">
        <span
          className={cn("flex items-center gap-1", unread && "font-semibold")}
        >
          <span className="truncate">{name}</span>
          {chat.pinned && (
            <Pin
              role="img"
              aria-label={t.chatExtras.pinned}
              className="size-3.5 shrink-0 text-muted"
            />
          )}
          {chat.mutedUntil && (
            <BellOff
              role="img"
              aria-label={t.chatExtras.muted}
              className="size-3.5 shrink-0 text-muted"
            />
          )}
        </span>
        {typing ? (
          <span className="block truncate text-xs text-muted">
            {t.direct.typing}
          </span>
        ) : (
          lastMessage && (
            <span className="flex text-xs text-muted">
              <span
                className={cn("truncate", unread && "font-semibold text-ink")}
              >
                {snippet(lastMessage, Boolean(chat.group))}
              </span>
              <span className="shrink-0 whitespace-pre">
                {" · "}
                {formatAgo(
                  new Date(lastMessage.createdAt),
                  locale,
                  undefined,
                  timeZone,
                )}
              </span>
            </span>
          )
        )}
      </span>
      {unread && <UnreadDot />}
    </>
  );
  if (onOpen)
    return (
      <button
        type="button"
        onClick={() => onOpen(chat.id)}
        className={cn(rowClass(false), "w-full pl-3 text-left lg:px-3")}
      >
        {content}
      </button>
    );
  return (
    <SafeLink
      href={`/direct/t/${chat.id}`}
      aria-current={active ? "page" : undefined}
      className={rowClass(active)}
    >
      {content}
    </SafeLink>
  );
}

function Results({ q }: { q: string }) {
  const t = useT();
  const { locale } = useLocale();
  const { timeZone } = useMe();
  const nameOf = useChatName();
  const { data, error, isFetching, refetch } = useChatSearch(q);
  if (!data)
    return error ? (
      <LoadError error={error} pending={isFetching} onRetry={() => refetch()} />
    ) : (
      <RowsLoading />
    );
  const { conversations, messages } = data;
  if (!conversations.length && !messages.length)
    return (
      <p role="status" className="px-6 py-16 text-center text-sm text-muted">
        {t.direct.nothing}
      </p>
    );
  return (
    <>
      {conversations.length > 0 && (
        <section aria-label={t.direct.chats}>
          <h2 className="px-4 py-2 font-bold lg:px-6">{t.direct.chats}</h2>
          <ul>
            {conversations.map((chat) => (
              <li key={chat.id}>
                <Row chat={chat} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {messages.length > 0 && (
        <section aria-label={t.direct.messages}>
          <h2 className="px-4 py-2 font-bold lg:px-6">{t.direct.messages}</h2>
          <ul>
            {messages.map((message) => (
              <li key={message.id}>
                <SafeLink
                  href={`/direct/t/${message.conversationId}?m=${message.seq}`}
                  className={rowClass(false)}
                >
                  <ChatAvatar chat={message} className="size-14 text-xl" />
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="block truncate">{nameOf(message)}</span>
                    <span className="line-clamp-2 text-xs break-words text-muted">
                      {message.body} ·{" "}
                      {formatAgo(
                        new Date(message.createdAt),
                        locale,
                        undefined,
                        timeZone,
                      )}
                    </span>
                  </span>
                </SafeLink>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
