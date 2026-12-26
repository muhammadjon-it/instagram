"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, CirclePlus, Link2, Search, Share } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { useFail } from "@/features/interactions/api";
import { useCopyLink } from "@/features/interactions/copyLink";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { api } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { Skeleton } from "@/shared/ui/skeleton";
import { showToast } from "@/shared/ui/toast";
import {
  refreshChats,
  useSharePeople,
  type Chat,
  type ShareCard,
  type SharePerson,
} from "./api";
import { useDebounced } from "./NewMessage";
import { ChatAvatar, useChatName } from "./people";

const MAX = 10;
const MAX_TEXT = 1000;

// Панели «Ирсол» барои пост, Story ва профил (009-AC22–AC27).
export function SharePanel({
  card,
  path,
  onAddToStory,
  onSent,
  onClose,
}: {
  card: ShareCard;
  path: string; // суроғаи пайванд
  onAddToStory?: () => void;
  onSent?: (count: number) => void;
  onClose: () => void;
}) {
  const t = useT();
  const client = useQueryClient();
  const link = useCopyLink(path);
  const [text, setText] = useState("");
  const [chosen, setChosen] = useState<SharePerson[]>([]);
  const [groups, setGroups] = useState<Chat[]>([]); // гурӯҳҳои интихобшуда
  const chatName = useChatName();
  const total = chosen.length + groups.length;
  const [body, setBody] = useState("");
  const query = useSharePeople(useDebounced(text));
  // Як калид барои як мазмун: такрор ба касе паёми дуюм намефиристад.
  const last = useRef({ text: "", key: "" });
  const send = useMutation({
    mutationFn: () => {
      const input = {
        card,
        accountIds: chosen.map((person) => person.id),
        ...(groups.length && { conversationIds: groups.map(({ id }) => id) }),
        ...(body.trim() && { body }),
      };
      const text = JSON.stringify(input);
      if (last.current.text !== text)
        last.current = { text, key: crypto.randomUUID() };
      return api<{ sent: { accountId: string }[]; failed: string[] }>(
        "/shares",
        { method: "POST", body: { ...input, key: last.current.key } },
      );
    },
    onSuccess({ sent, failed }) {
      refreshChats(client);
      if (sent.length) onSent?.(sent.length);
      if (failed.length) {
        const names = [
          ...chosen.map(({ id, username }) => ({ id, name: username })),
          ...groups.map((group) => ({ id: group.id, name: chatName(group) })),
        ]
          .filter(({ id }) => failed.includes(id))
          .map(({ name }) => name);
        showToast(t.direct.share.failed(names.join(", ")), "error");
      } else showToast(t.direct.share.sent);
      onClose();
    },
    onError: useFail(),
  });
  const toggle = (person: SharePerson) => {
    if (chosen.some((one) => one.id === person.id))
      return setChosen(chosen.filter((one) => one.id !== person.id));
    if (total >= MAX) return showToast(t.direct.share.limit(MAX), "error");
    setChosen([...chosen, person]);
  };
  const toggleGroup = (group: Chat) => {
    if (groups.some((one) => one.id === group.id))
      return setGroups(groups.filter((one) => one.id !== group.id));
    if (total >= MAX) return showToast(t.direct.share.limit(MAX), "error");
    setGroups([...groups, group]);
  };
  const people = query.data?.pages.flatMap((page) => page.people);
  const chats = query.data?.pages[0].groups ?? [];
  const url = `${location.origin}${path}`;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={t.direct.share.title} className="md:w-[548px]">
        <div className="flex h-[min(560px,80dvh)] flex-col">
          <div className="relative m-4 mb-2 shrink-0">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted"
            />
            <input
              type="search"
              value={text}
              maxLength={100}
              aria-label={t.direct.share.search}
              placeholder={t.direct.share.search}
              onChange={(event) => setText(event.target.value)}
              className="h-10 w-full rounded-full bg-secondary pr-4 pl-10 text-base placeholder:text-muted md:text-sm"
            />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-2">
            {!people ? (
              query.error ? (
                <LoadError
                  error={query.error}
                  pending={query.isFetching}
                  onRetry={() => query.refetch()}
                />
              ) : (
                <div
                  data-skeleton
                  className="grid grid-cols-3 gap-y-4 pt-3 md:grid-cols-4"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((item) => (
                    <div
                      key={item}
                      className="flex flex-col items-center gap-2"
                    >
                      <Skeleton className="size-18 rounded-full" />
                      <Skeleton className="h-3 w-16" />
                    </div>
                  ))}
                </div>
              )
            ) : people.length || chats.length ? (
              <>
                {chats.length > 0 && (
                  <ul
                    aria-label={t.groups.group}
                    className="grid grid-cols-3 md:grid-cols-4"
                  >
                    {chats.map((chat) => {
                      const on = groups.some((one) => one.id === chat.id);
                      return (
                        <li key={chat.id}>
                          <button
                            type="button"
                            aria-pressed={on}
                            aria-label={chatName(chat)}
                            onClick={() => toggleGroup(chat)}
                            className="flex w-full flex-col items-center gap-2 rounded-xl px-1 py-3 text-center text-xs -outline-offset-2 hover:bg-surface"
                          >
                            <span className="relative">
                              <ChatAvatar
                                chat={chat}
                                className="size-18 text-2xl"
                              />
                              {on && (
                                <span className="absolute right-0 bottom-0 flex size-6 items-center justify-center rounded-full border-2 border-popover bg-primary text-white">
                                  <Check
                                    className="size-3.5"
                                    aria-hidden="true"
                                  />
                                </span>
                              )}
                            </span>
                            <span className="line-clamp-2 max-w-full break-words">
                              {chatName(chat)}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
                <ul
                  aria-label={t.direct.share.people}
                  className="grid grid-cols-3 md:grid-cols-4"
                >
                  {people.map((person) => {
                    const on = chosen.some((one) => one.id === person.id);
                    return (
                      <li key={person.id}>
                        <button
                          type="button"
                          aria-pressed={on}
                          aria-label={person.username}
                          onClick={() => toggle(person)}
                          className="flex w-full flex-col items-center gap-2 rounded-xl px-1 py-3 text-center text-xs -outline-offset-2 hover:bg-surface"
                        >
                          <span className="relative">
                            <Avatar
                              name={person.username}
                              mediaId={person.avatarMediaId}
                              className="size-18 text-2xl"
                            />
                            {on && (
                              <span className="absolute right-0 bottom-0 flex size-6 items-center justify-center rounded-full border-2 border-popover bg-primary text-white">
                                <Check
                                  className="size-3.5"
                                  aria-hidden="true"
                                />
                              </span>
                            )}
                          </span>
                          <span className="line-clamp-2 max-w-full break-words">
                            {person.displayName || person.username}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <LoadMore query={query} />
              </>
            ) : (
              <p role="status" className="p-6 text-center text-sm text-muted">
                {t.direct.nothing}
              </p>
            )}
          </div>
          <div className="shrink-0 border-t border-line">
            {total ? (
              <form
                className="flex flex-col gap-3 p-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  send.mutate();
                }}
              >
                <input
                  value={body}
                  maxLength={MAX_TEXT}
                  aria-label={t.direct.message}
                  placeholder={t.direct.share.message}
                  onChange={(event) => setBody(event.target.value)}
                  className="h-11 w-full bg-transparent px-1 text-base outline-none placeholder:text-muted md:text-sm"
                />
                <Button type="submit" size="profile" pending={send.isPending}>
                  {t.direct.share.send}
                  {total > 1 && ` (${total})`}
                </Button>
              </form>
            ) : (
              <div className="flex justify-center gap-2 overflow-x-auto p-3">
                <Way
                  icon={<Link2 aria-hidden="true" />}
                  label={t.interactions.copyLink}
                  onClick={link.copy}
                />
                {onAddToStory && (
                  <Way
                    icon={<CirclePlus aria-hidden="true" />}
                    label={t.stories.addToStory}
                    onClick={() => {
                      onClose();
                      onAddToStory();
                    }}
                  />
                )}
                {"share" in navigator && (
                  <Way
                    icon={<Share aria-hidden="true" />}
                    label={t.posts.shareApps}
                    // Бастани равзанаи система хато нест.
                    onClick={() => navigator.share({ url }).catch(() => {})}
                  />
                )}
              </div>
            )}
          </div>
        </div>
        {link.dialog}
      </DialogContent>
    </Dialog>
  );
}

const Way = ({
  icon,
  label,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  onClick: () => void;
}) => (
  <button
    type="button"
    onClick={onClick}
    className="group flex w-24 shrink-0 flex-col items-center gap-2 rounded-xl py-2 text-center text-xs -outline-offset-2"
  >
    <span className="flex size-12 items-center justify-center rounded-full bg-secondary group-hover:bg-line [&_svg]:size-5">
      {icon}
    </span>
    {label}
  </button>
);
