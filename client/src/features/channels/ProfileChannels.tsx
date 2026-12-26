"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Megaphone } from "lucide-react";
import { useRouter } from "next/navigation";
import { refreshChats, type Chat } from "@/features/direct/api";
import { useFail } from "@/features/interactions/api";
import { api } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/button";
import { startProgress } from "@/shared/ui/NavProgress";

type Channel = {
  id: string;
  title: string;
  avatarMediaId: string | null;
  ownerId: string;
  memberCount: number;
  joined: boolean;
};

// Каналҳои соҳиби профил: аз ин ҷо ҳар кас дохил мешавад (R-177).
export function ProfileChannels({ accountId }: { accountId: string }) {
  const t = useT();
  const router = useRouter();
  const client = useQueryClient();
  const { data } = useQuery({
    queryKey: ["channels", accountId],
    queryFn: () =>
      api<{ channels: Channel[] }>(`/channels?accountId=${accountId}`),
    staleTime: 0,
  });
  const open = (id: string) => {
    startProgress(`/direct/t/${id}`);
    router.push(`/direct/t/${id}`);
  };
  const join = useMutation({
    mutationFn: (id: string) =>
      api<Chat>(`/channels/${id}/join`, { method: "POST", body: {} }),
    onSuccess({ id }) {
      refreshChats(client);
      client.invalidateQueries({ queryKey: ["channels"] });
      open(id);
    },
    onError: useFail(),
  });
  if (!data?.channels.length) return null;
  return (
    <section aria-label={t.channels.title}>
      <ul className="flex flex-col gap-2">
        {data.channels.map((channel) => (
          <li
            key={channel.id}
            className="flex min-h-14 items-center gap-3 rounded-xl bg-surface px-4 py-2 text-sm"
          >
            <Avatar name={channel.title} mediaId={channel.avatarMediaId} />
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 font-semibold">
                <Megaphone className="size-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{channel.title}</span>
              </span>
              <span className="block text-ink/75">
                {t.channels.subscribers(channel.memberCount)}
              </span>
            </span>
            <Button
              variant={channel.joined ? "secondary" : "primary"}
              pending={join.isPending && join.variables === channel.id}
              onClick={() =>
                channel.joined ? open(channel.id) : join.mutate(channel.id)
              }
            >
              {channel.joined ? t.channels.open : t.channels.join}
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
