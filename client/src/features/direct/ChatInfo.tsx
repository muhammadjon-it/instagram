"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Play, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChannelInfo } from "@/features/channels/ChannelInfo";
import { GroupInfo } from "@/features/groups/GroupInfo";
import { ReportDialog } from "@/features/interactions/ReportDialog";
import { ConfirmDialog } from "@/features/profile/ConfirmDialog";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { Toggle } from "@/features/profile/Toggle";
import { useRestrict } from "@/features/profile/useProfile";
import type { Media } from "@/features/posts/api";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { SafeLink } from "@/shared/ui/SafeLink";
import { Skeleton } from "@/shared/ui/skeleton";
import {
  chatKey,
  refreshChats,
  useDeleteChat,
  useFiles,
  type ChatData,
} from "./api";
import { Thumb } from "@/features/posts/Thumb";
import { ChatSettings } from "./ChatOptions";
import { MediaViewer } from "./MediaViewer";
import { PersonAvatar, useChatName, useSnippet } from "./people";

const ROW =
  "flex min-h-13 w-full items-center px-6 text-left -outline-offset-2 hover:bg-surface";

// Панели рост, дар экрани хурдтар ба ҷойи чат (009-AC32).
export function ChatInfo({
  data: { chat, messages },
  onClose,
}: {
  data: ChatData;
  onClose: () => void;
}) {
  const t = useT();
  const router = useRouter();
  const client = useQueryClient();
  const snippet = useSnippet();
  const restrict = useRestrict();
  const remove = useDeleteChat(chat.id, () => router.replace("/direct"));
  const [dialog, setDialog] = useState<"block" | "delete" | "report" | null>(
    null,
  );
  const close = () => setDialog(null);
  const { other, group } = chat;
  const name = useChatName()(chat);
  const refresh = () => {
    client.invalidateQueries({ queryKey: chatKey(chat.id) });
    refreshChats(client);
  };
  const lastTheirs = messages.findLast(
    (m) => other && m.senderId === other.id && !m.event,
  );
  const person = other && (
    <>
      <PersonAvatar person={other} className="size-14 text-xl" />
      <span className="min-w-0 text-sm">
        <span className="block truncate font-semibold">{name}</span>
        {!other.deleted && (
          <span className="block truncate text-muted">{other.username}</span>
        )}
      </span>
    </>
  );
  return (
    <aside
      aria-label={t.direct.info.title}
      className="flex w-full min-w-0 flex-col border-line desktop:w-[340px] desktop:shrink-0 desktop:border-l"
    >
      <header className="flex h-15 shrink-0 items-center justify-between border-b border-line pr-2 pl-6 md:h-19">
        <h2 className="text-xl font-bold">{t.direct.info.title}</h2>
        <Button
          variant="ghost"
          size="icon"
          autoFocus
          aria-label={t.common.close}
          onClick={onClose}
        >
          <X aria-hidden="true" />
        </Button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {group &&
          (group.isChannel ? (
            <ChannelInfo chat={chat} group={group} />
          ) : (
            <GroupInfo chat={chat} group={group} />
          ))}
        {other && (
          <section className="border-b border-line py-3">
            <h3 className="px-6 pb-2 font-semibold">{t.direct.info.member}</h3>
            {other.deleted ? (
              <div className="flex items-center gap-3 px-6 py-2">{person}</div>
            ) : (
              <SafeLink
                href={`/${other.username}`}
                className="flex items-center gap-3 px-6 py-2 -outline-offset-2 hover:bg-surface"
              >
                {person}
              </SafeLink>
            )}
          </section>
        )}
        <ChatSettings chat={chat} />
        <section className="border-b border-line py-3">
          <h3 className="px-6 pb-2 font-semibold">{t.direct.info.files}</h3>
          <Files id={chat.id} count={messages.length} />
        </section>
        <div className="py-2 text-sm">
          {other && !other.deleted && (
            <>
              {!chat.blocked && (
                <div className="px-6 py-1">
                  <Toggle
                    label={t.profile.restrict}
                    checked={chat.restricted}
                    disabled={restrict.isPending}
                    onChange={(restricted) =>
                      restrict.mutate(
                        { id: other.id, restricted },
                        { onSuccess: refresh },
                      )
                    }
                  />
                </div>
              )}
              {lastTheirs && (
                <button
                  type="button"
                  className={ROW}
                  onClick={() => setDialog("report")}
                >
                  {t.direct.report}
                </button>
              )}
              <button
                type="button"
                className={`${ROW} text-danger-ink`}
                onClick={() => setDialog("block")}
              >
                {chat.blocked ? t.profile.unblock : t.profile.block}
              </button>
            </>
          )}
          <button
            type="button"
            className={`${ROW} text-danger-ink`}
            onClick={() => setDialog("delete")}
          >
            {t.direct.info.delete}
          </button>
        </div>
      </div>
      {dialog === "report" && lastTheirs && (
        <ReportDialog
          kind="MESSAGE"
          targetId={lastTheirs.id}
          note={
            <>
              {t.direct.info.reportHint}{" "}
              <span className="text-ink">«{snippet(lastTheirs)}»</span>
            </>
          }
          onClose={close}
        />
      )}
      {dialog === "block" && other && (
        <ConfirmDialog
          title={
            chat.blocked
              ? t.profile.unblockTitle(name)
              : t.profile.blockTitle(name)
          }
          text={chat.blocked ? t.profile.unblockHint : t.profile.blockHint}
          action={chat.blocked ? t.profile.unblock : t.profile.block}
          danger={!chat.blocked}
          pending={restrict.isPending}
          onClose={close}
          onConfirm={() =>
            restrict.mutate(
              { id: other.id, blocked: !chat.blocked },
              {
                onSuccess() {
                  refresh();
                  close();
                },
              },
            )
          }
        />
      )}
      {dialog === "delete" && (
        <ConfirmDialog
          title={t.direct.info.deleteTitle}
          text={t.direct.info.deleteHint}
          action={t.direct.info.delete}
          danger
          pending={remove.isPending}
          onClose={close}
          onConfirm={() => remove.mutate()}
        />
      )}
    </aside>
  );
}

function Files({ id, count }: { id: string; count: number }) {
  const t = useT();
  const query = useFiles(id);
  const [open, setOpen] = useState<Media | null>(null);
  const { data, refetch } = query;
  // Паёми нав ё Unsend: рӯйхати файлҳо низ нав мешавад.
  const before = useRef(count);
  useEffect(() => {
    if (before.current !== count) refetch();
    before.current = count;
  }, [count, refetch]);
  if (!data)
    return query.error ? (
      <LoadError
        error={query.error}
        pending={query.isFetching}
        onRetry={() => refetch()}
      />
    ) : (
      <div className="grid grid-cols-3 gap-0.5">
        {[1, 2, 3].map((item) => (
          <Skeleton key={item} className="aspect-square rounded-none" />
        ))}
      </div>
    );
  const files = data.pages.flatMap((page) => page.messages.toReversed());
  if (!files.length)
    return (
      <p className="px-6 py-2 text-sm text-muted">{t.direct.info.noFiles}</p>
    );
  return (
    <>
      <ul className="grid grid-cols-3 gap-0.5">
        {files.map(
          ({ id: key, media, content }) =>
            media && (
              <li key={key}>
                <button
                  type="button"
                  aria-label={`${t.direct.openFile}: ${t.direct.content[content]}`}
                  onClick={() => setOpen(media)}
                  className="relative block aspect-square w-full -outline-offset-2"
                >
                  <Thumb media={media} className="size-full" />
                  {content === "VIDEO" && (
                    <Play className="absolute top-2 right-2 size-4 fill-white text-white drop-shadow" />
                  )}
                </button>
              </li>
            ),
        )}
      </ul>
      <LoadMore query={query} />
      {open && <MediaViewer media={open} onClose={() => setOpen(null)} />}
    </>
  );
}
