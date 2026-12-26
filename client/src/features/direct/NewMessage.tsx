"use client";

import { useMutation } from "@tanstack/react-query";
import { cn } from "cn";
import { Check, Megaphone, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { NewChannel } from "@/features/channels/NewChannel";
import { NewGroup } from "@/features/groups/NewGroup";
import { useFail } from "@/features/interactions/api";
import { RowsSkeleton } from "@/features/interactions/RowsSkeleton";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { startProgress } from "@/shared/ui/NavProgress";
import { openChat, useSharePeople } from "./api";
import { closeNewMessage, useNewMessage } from "./newMessageStore";

// Чати ҷуфтро мекушояд. Агар он бошад, ҳамон чат меояд (009-AC1). onOpen: дар равзанаи хурд, на дар саҳифа.
export function useOpenChat(onOpen?: (id: string) => void) {
  const router = useRouter();
  return useMutation({
    mutationFn: openChat,
    onSuccess({ id }) {
      closeNewMessage();
      if (onOpen) return onOpen(id);
      startProgress(`/direct/t/${id}`);
      router.push(`/direct/t/${id}`);
    },
    onError: useFail(),
  });
}

export function useDebounced(text: string) {
  const [q, setQ] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setQ(text.trim()), text ? 300 : 0);
    return () => clearTimeout(timer);
  }, [text]);
  return q;
}

type Props = { onOpen?: (id: string) => void };

export function NewMessage({ onOpen }: Props) {
  const open = useNewMessage((state) => state.open);
  return open ? <NewMessageDialog onOpen={onOpen} /> : null;
}

function NewMessageDialog({ onOpen }: Props) {
  const t = useT();
  const [text, setText] = useState("");
  const [chosen, setChosen] = useState<string | null>(null);
  const query = useSharePeople(useDebounced(text));
  const start = useOpenChat(onOpen);
  const people = query.data?.pages.flatMap((page) => page.people);
  const [group, setGroup] = useState(false);
  const [channel, setChannel] = useState(false);
  if (channel) return <NewChannel onClose={closeNewMessage} />;
  if (group) return <NewGroup onClose={closeNewMessage} />;
  return (
    <Dialog open onOpenChange={(open) => !open && closeNewMessage()}>
      <DialogContent title={t.direct.newMessage} className="md:w-[548px]">
        <div className="flex h-[min(520px,75dvh)] flex-col">
          <label className="flex h-13 shrink-0 items-center gap-3 border-b border-line px-4">
            <span className="font-semibold">{t.direct.to}:</span>
            <input
              autoFocus
              value={text}
              maxLength={100}
              aria-label={t.direct.search}
              placeholder={t.direct.search}
              onChange={(event) => setText(event.target.value)}
              className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted"
            />
          </label>
          <button
            type="button"
            onClick={() => setGroup(true)}
            className="flex min-h-13 shrink-0 items-center gap-3 border-b border-line px-4 text-left text-sm font-semibold -outline-offset-2 hover:bg-surface"
          >
            <Users className="size-5" aria-hidden="true" />
            {t.groups.create}
          </button>
          <button
            type="button"
            onClick={() => setChannel(true)}
            className="flex min-h-13 shrink-0 items-center gap-3 border-b border-line px-4 text-left text-sm font-semibold -outline-offset-2 hover:bg-surface"
          >
            <Megaphone className="size-5" aria-hidden="true" />
            {t.channels.create}
          </button>
          <div className="min-h-0 flex-1 overflow-y-auto py-2">
            {!people ? (
              query.error ? (
                <LoadError
                  error={query.error}
                  pending={query.isFetching}
                  onRetry={() => query.refetch()}
                />
              ) : (
                <RowsSkeleton />
              )
            ) : people.length ? (
              <div role="radiogroup" aria-label={t.direct.share.people}>
                {people.map((person) => (
                  <button
                    key={person.id}
                    type="button"
                    role="radio"
                    aria-checked={chosen === person.id}
                    onClick={() => setChosen(person.id)}
                    className="flex min-h-15 w-full items-center gap-3 px-4 py-2 text-left -outline-offset-2 hover:bg-surface"
                  >
                    <Avatar
                      name={person.username}
                      mediaId={person.avatarMediaId}
                    />
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="block truncate font-semibold">
                        {person.displayName || person.username}
                      </span>
                      <span className="block truncate text-muted">
                        {person.username}
                      </span>
                    </span>
                    <span
                      aria-hidden="true"
                      className={cn(
                        "flex size-6 shrink-0 items-center justify-center rounded-full border-2",
                        chosen === person.id
                          ? "border-ink bg-ink text-bg"
                          : "border-line",
                      )}
                    >
                      {chosen === person.id && <Check className="size-4" />}
                    </span>
                  </button>
                ))}
                <LoadMore query={query} />
              </div>
            ) : (
              <p role="status" className="p-6 text-center text-sm text-muted">
                {t.direct.nothing}
              </p>
            )}
          </div>
          <div className="shrink-0 p-4">
            <Button
              size="profile"
              className="w-full"
              disabled={!chosen}
              pending={start.isPending}
              onClick={() => chosen && start.mutate(chosen)}
            >
              {t.direct.chat}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
