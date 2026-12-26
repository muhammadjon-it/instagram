"use client";

import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useMe } from "@/features/auth/session";
import type { Chat, Group } from "@/features/direct/api";
import { useGroupAction } from "@/features/groups/api";
import { GroupPhoto, GroupTitle } from "@/features/groups/GroupInfo";
import type { Account } from "@/features/interactions/api";
import { ConfirmDialog } from "@/features/profile/ConfirmDialog";
import { LoadMore } from "@/features/profile/LoadMore";
import { api } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/button";
import { SafeLink } from "@/shared/ui/SafeLink";

// Қисми канал дар «Тафсилот». Рӯйхати аъзоёнро танҳо соҳиб мебинад.
export function ChannelInfo({ chat, group }: { chat: Chat; group: Group }) {
  const t = useT();
  const words = t.channels;
  const me = useMe();
  const client = useQueryClient();
  const isOwner = group.adminId === me.id && !group.left;
  const [asking, setAsking] = useState(false);
  const leave = useGroupAction(chat.id, () =>
    api<Chat>(`/channels/${chat.id}/leave`, { method: "POST", body: {} }),
  );
  const [owner] = group.members;
  return (
    <>
      <section className="flex flex-col items-center gap-2 border-b border-line px-6 py-4 text-center">
        <GroupPhoto chat={chat} canChange={isOwner} />
        {isOwner ? (
          <GroupTitle key={group.title ?? ""} chat={chat} title={group.title} />
        ) : (
          <p className="max-w-full font-semibold break-words">{group.title}</p>
        )}
        <p className="text-sm text-muted">
          {words.subscribers(group.memberCount ?? 0)}
        </p>
        {owner && !owner.deleted && (
          <p className="text-sm">
            {words.owner}:{" "}
            <SafeLink href={`/${owner.username}`} className="font-semibold">
              {owner.username}
            </SafeLink>
          </p>
        )}
        {group.left && (
          <p role="status" className="text-sm text-muted">
            {words.left}
          </p>
        )}
      </section>
      <section className="border-b border-line py-3">
        {isOwner && <Members chat={chat} />}
        {!group.left && (
          <button
            type="button"
            className="mt-1 flex min-h-13 w-full items-center px-6 text-left text-sm text-danger-ink -outline-offset-2 hover:bg-surface"
            onClick={() => setAsking(true)}
          >
            {isOwner ? words.close : words.leave}
          </button>
        )}
      </section>
      {asking && (
        <ConfirmDialog
          title={isOwner ? words.closeTitle : words.leaveTitle}
          text={isOwner ? words.closeHint : words.leaveHint}
          action={isOwner ? words.close : words.leave}
          danger
          pending={leave.isPending}
          onClose={() => setAsking(false)}
          onConfirm={() =>
            leave.mutate(undefined, {
              onSuccess() {
                setAsking(false);
                client.invalidateQueries({ queryKey: ["channels"] });
              },
            })
          }
        />
      )}
    </>
  );
}

function Members({ chat }: { chat: Chat }) {
  const t = useT();
  const words = t.channels;
  const me = useMe();
  const client = useQueryClient();
  const key = ["channel-members", chat.id];
  const query = useInfiniteQuery({
    queryKey: key,
    queryFn: ({ pageParam }) =>
      api<{ accounts: Account[]; nextCursor: string | null }>(
        `/channels/${chat.id}/members${pageParam ? `?cursor=${pageParam}` : ""}`,
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    staleTime: 0,
  });
  const remove = useGroupAction(chat.id, (id: string) =>
    api<Chat>(`/channels/${chat.id}/members/${id}`, { method: "DELETE" }),
  );
  const people = (
    query.data?.pages.flatMap((page) => page.accounts) ?? []
  ).filter((person) => person.id !== me.id);
  return (
    <>
      <h3 className="px-6 pb-2 font-semibold">{words.members}</h3>
      <ul aria-label={words.members}>
        {people.map((person) => (
          <li
            key={person.id}
            className="flex min-h-15 items-center gap-3 px-6 text-sm"
          >
            <Avatar name={person.username} mediaId={person.avatarMediaId} />
            <SafeLink
              href={`/${person.username}`}
              className="min-w-0 flex-1 truncate font-semibold"
            >
              {person.username}
            </SafeLink>
            <Button
              variant="ghost"
              className="h-11 text-danger-ink"
              aria-label={words.removeName(person.username)}
              disabled={remove.isPending}
              onClick={() =>
                remove.mutate(person.id, {
                  onSuccess: () => client.invalidateQueries({ queryKey: key }),
                })
              }
            >
              {words.remove}
            </Button>
          </li>
        ))}
      </ul>
      <LoadMore query={query} />
    </>
  );
}
