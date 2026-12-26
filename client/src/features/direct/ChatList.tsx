"use client";

import { cn } from "cn";
import {
  ArrowLeft,
  ChevronRight,
  Ellipsis,
  Search,
  SquarePen,
  X,
} from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useMe } from "@/features/auth/session";
import { ConfirmDialog } from "@/features/profile/ConfirmDialog";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { formatAgo } from "@/shared/i18n/dates";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from "@/shared/ui/action-menu";
import { Button } from "@/shared/ui/button";
import { SafeLink } from "@/shared/ui/SafeLink";
import { Skeleton } from "@/shared/ui/skeleton";
import {
  FOLDER_PATHS,
  useChats,
  useDeleteChat,
  useChatSearch,
  type Chat,
  type Folder,
} from "./api";
import { useTyping } from "./live";
import { openNewMessage } from "./newMessageStore";
import { PersonAvatar, UnreadDot, usePersonName, useSnippet } from "./people";

// Қисми чап: дар компютер ҳамеша, дар телефон саҳифаи алоҳида (009-AC37).
export function ChatList() {
  const t = useT();
  const { username } = useMe();
  const pathname = usePathname();
  const folder: Folder = pathname.startsWith(FOLDER_PATHS.HIDDEN)
    ? "hidden"
    : pathname.startsWith(FOLDER_PATHS.REQUESTS)
      ? "requests"
      : "chats";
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
        "flex min-h-0 w-full flex-col border-line md:w-75 md:shrink-0 md:border-r lg:w-[398px]",
        inChat && "max-md:hidden",
      )}
    >
      {folder !== "chats" ? (
        <header className="flex h-15 shrink-0 items-center gap-2 px-2 md:mt-3">
          <Button asChild variant="ghost" size="icon">
            <SafeLink
              href={
                folder === "hidden" ? FOLDER_PATHS.REQUESTS : FOLDER_PATHS.CHATS
              }
              aria-label={t.common.back}
            >
              <ArrowLeft aria-hidden="true" />
            </SafeLink>
          </Button>
          <h1 className="text-base font-bold">
            {folder === "hidden" ? t.direct.hiddenTitle : t.direct.requests}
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
      <div className="min-h-0 flex-1 overflow-y-auto pb-2">
        {searching && folder === "chats" ? (
          <Results q={q} />
        ) : (
          <Rows folder={folder} />
        )}
      </div>
    </section>
  );
}

function Rows({ folder }: { folder: Folder }) {
  const t = useT();
  const query = useChats(folder);
  const { requestCount: requests = 0, hiddenCount = 0 } =
    query.data?.pages[0] ?? {};
  const heading = folder === "chats" && (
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
          {folder === "hidden" ? t.direct.hiddenHint : t.direct.requestsHint}
        </p>
      )}
      {folder === "requests" && hiddenCount > 0 && (
        <SafeLink
          href={FOLDER_PATHS.HIDDEN}
          className="flex min-h-11 items-center justify-between px-4 text-sm font-semibold -outline-offset-2 hover:bg-surface lg:px-6"
        >
          {t.direct.hiddenRequests(hiddenCount)}
          <ChevronRight className="size-5 text-muted" aria-hidden="true" />
        </SafeLink>
      )}
      {chats.length ? (
        <ul>
          {chats.map((chat) => (
            <li key={chat.id}>
              <Row chat={chat} />
            </li>
          ))}
        </ul>
      ) : (
        !query.hasNextPage && (
          <div className="px-6 py-16 text-center text-sm">
            <p className="font-semibold">
              {folder === "chats" ? t.direct.empty : t.direct.requestsEmpty}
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

function Row({ chat }: { chat: Chat }) {
  const t = useT();
  const { locale } = useLocale();
  const { timeZone } = useMe();
  const nameOf = usePersonName();
  const snippet = useSnippet();
  const typing = useTyping((state) => state.chats[chat.id]);
  const active = usePathname() === `/direct/t/${chat.id}`;
  const name = nameOf(chat.other);
  const { lastMessage } = chat;
  const unread = chat.unread > 0;
  return (
    <div className="group relative">
      <SafeLink
        href={`/direct/t/${chat.id}`}
        aria-current={active ? "page" : undefined}
        className={cn(rowClass(active), "pr-13 lg:pr-14")}
      >
        <PersonAvatar
          person={chat.other}
          online={chat.presence?.online}
          className="size-14 text-xl"
        />
        <span className="min-w-0 flex-1 text-sm">
          <span className={cn("block truncate", unread && "font-semibold")}>
            {name}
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
                  {snippet(lastMessage)}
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
      </SafeLink>
      <RowMenu id={chat.id} name={name} active={active} />
    </div>
  );
}

// «•••»: бо муш ҳангоми рафтан ба сатр, дар экрани ламсӣ ҳамеша намоён аст.
function RowMenu({
  id,
  name,
  active,
}: {
  id: string;
  name: string;
  active: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const remove = useDeleteChat(id, () => {
    setAsking(false);
    if (active) router.replace(FOLDER_PATHS.CHATS);
  });
  return (
    <>
      <Menu>
        <MenuTrigger asChild>
          <button
            type="button"
            aria-label={t.direct.chatMenu(name)}
            className="absolute top-1/2 right-1 flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:text-ink lg:right-2 [@media(hover:hover)]:[.group:not(:hover,:focus-within)_&]:opacity-0"
          >
            <Ellipsis className="size-5" aria-hidden="true" />
          </button>
        </MenuTrigger>
        <MenuContent label={t.direct.chatMenu(name)}>
          <MenuItem
            className="font-bold text-danger-ink"
            onSelect={() => setAsking(true)}
          >
            {t.direct.info.delete}
          </MenuItem>
          <MenuItem>{t.profile.cancel}</MenuItem>
        </MenuContent>
      </Menu>
      {asking && (
        <ConfirmDialog
          title={t.direct.info.deleteTitle}
          text={t.direct.info.deleteHint}
          action={t.direct.info.delete}
          danger
          pending={remove.isPending}
          onClose={() => setAsking(false)}
          onConfirm={() => remove.mutate()}
        />
      )}
    </>
  );
}

function Results({ q }: { q: string }) {
  const t = useT();
  const { locale } = useLocale();
  const { timeZone } = useMe();
  const nameOf = usePersonName();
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
                  <PersonAvatar
                    person={message.other}
                    className="size-14 text-xl"
                  />
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="block truncate">
                      {nameOf(message.other)}
                    </span>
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
