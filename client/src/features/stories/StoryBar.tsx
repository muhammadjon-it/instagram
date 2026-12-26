"use client";

import { CircleAlert, LoaderCircle, Plus } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { useMe } from "@/features/auth/session";
import { useFail } from "@/features/interactions/api";
import { LiveBadge } from "@/features/live/LiveBadge";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/button";
import { SafeLink } from "@/shared/ui/SafeLink";
import { Skeleton } from "@/shared/ui/skeleton";
import {
  barAccounts,
  ENDING,
  refreshStories,
  useBar,
  useDeleteStory,
  useEnding,
  usePendingStories,
  useRetryStory,
  type Story,
} from "./api";
import { openComposer } from "./composerStore";
import { Scroller } from "./Scroller";
import { RingAvatar, useRingLabel } from "./StoryRing";
import { openViewer, useViewer } from "./viewerStore";

const item =
  "flex w-full flex-col items-center gap-1 rounded-xl py-1 text-xs -outline-offset-2";
const cell = "w-21.75 shrink-0 snap-start";
// Телефон: аз канори чап, доираи охир нимнамоён, мисли барнома. Компютер: доира 87px ва фосила 17px, бари қатор
// шумораи пурраи доираҳост (то 6, 607px). То 4 банд ба канори чапи пост (470px) баробар меистад.
const row = "mx-auto pt-2 pb-4 max-md:w-full";
const wide = "md:w-[min(607px,round(down,100%-3px,104px)-17px)]";
const narrow = "md:w-[470px]";
const FEW = 4;
const list = "flex gap-4.25 max-md:gap-2 max-md:px-1.5";

// Навор дар болои лента: аввал «Story-и шумо», баъд обунаҳо (008-AC19).
export function StoryBar() {
  const t = useT();
  const me = useMe();
  const query = useBar();
  const label = useRingLabel();
  const { data, error, isFetching, refetch } = query;
  if (!data)
    return error ? (
      <LoadError error={error} pending={isFetching} onRetry={() => refetch()} />
    ) : (
      <BarSkeleton />
    );
  const own = data.pages[0].own.ring;
  const { lives } = data.pages[0];
  const myLive = data.pages[0].own.liveId;
  const accounts = barAccounts(data);
  const ids = accounts.map(({ id }) => id);
  const count = 1 + (myLive ? 1 : 0) + lives.length + accounts.length;
  return (
    <section
      aria-label={t.stories.bar}
      className={`${row} ${count > FEW ? wide : narrow}`}
    >
      <Scroller className={`${list} max-md:scroll-px-1.5`}>
        <li className={`relative ${cell}`}>
          <button
            type="button"
            className={item}
            aria-label={own ? label(me.username, own, true) : t.stories.add}
            onClick={() =>
              own
                ? openViewer({ kind: "bar", ids: [me.id, ...ids], index: 0 })
                : openComposer()
            }
          >
            <Photo name={me.username} mediaId={me.avatarMediaId} ring={own} />
            <span className="w-full truncate text-center">
              {t.stories.yours}
            </span>
          </button>
          {own ? (
            <button
              type="button"
              aria-label={t.stories.add}
              onClick={() => openComposer()}
              className={`${plus} hover:bg-primary-hover`}
            >
              <Plus className="size-4" aria-hidden="true" />
            </button>
          ) : (
            <span aria-hidden="true" className={`${plus} pointer-events-none`}>
              <Plus className="size-4" />
            </span>
          )}
        </li>
        {[...(myLive ? [{ ...me, liveId: myLive }] : []), ...lives].map(
          ({ liveId, username, avatarMediaId }) => (
            <li key={liveId} className={cell}>
              <SafeLink
                href={`/live/${liveId}`}
                className={item}
                aria-label={t.live.watch(username)}
              >
                <span className="relative flex size-21.75 items-center justify-center rounded-full border-3 border-badge">
                  <Avatar
                    name={username}
                    mediaId={avatarMediaId}
                    className="size-18.75 text-2xl"
                  />
                  <LiveBadge className="absolute -bottom-1.5" />
                </span>
                <span className="w-full truncate text-center">{username}</span>
              </SafeLink>
            </li>
          ),
        )}
        {accounts.map((account, index) => (
          <li key={account.id} className={cell}>
            <button
              type="button"
              className={item}
              aria-label={label(account.username, account.ring ?? "SEEN")}
              onClick={() => openViewer({ kind: "bar", ids, index })}
            >
              <Photo
                name={account.username}
                mediaId={account.avatarMediaId}
                ring={account.ring}
              />
              <span
                className={`w-full truncate text-center ${account.ring?.startsWith("SEEN") ? "text-muted" : ""}`}
              >
                {account.username}
              </span>
            </button>
          </li>
        ))}
        {query.hasNextPage && (
          <li className={cell}>
            <LoadMore query={query} />
          </li>
        )}
      </Scroller>
    </section>
  );
}

const plus =
  "absolute top-16.75 right-0.5 flex size-6 items-center justify-center rounded-full border-2 border-bg bg-primary text-white max-md:bg-ink max-md:text-bg";

// Ҷойи якхела бо ҳалқа ва бе он: 87px.
const Photo = (props: Omit<Parameters<typeof RingAvatar>[0], "className">) => (
  <span className="flex size-21.75 items-center justify-center">
    <RingAvatar {...props} className="size-18.75 text-2xl" width="p-[3px]" />
  </span>
);

export const BarSkeleton = () => (
  <div data-skeleton className={`${row} ${wide} ${list} overflow-hidden`}>
    {[1, 2, 3, 4, 5, 6].map((key) => (
      <div
        key={key}
        className="flex w-21.75 shrink-0 flex-col items-center gap-2 py-1"
      >
        <Skeleton className="size-21.75 rounded-full" />
        <Skeleton className="h-3 w-14" />
      </div>
    ))}
  </div>
);

// Қатори «Ба қарибӣ тамом мешавад» дар лента: баъди дидан Story аз он меравад (R-198).
export function EndingStories() {
  const t = useT();
  const client = useQueryClient();
  const label = useRingLabel();
  const open = useViewer((state) => Boolean(state.source));
  const accounts = useEnding().data?.accounts;
  useEffect(() => {
    if (!open) client.invalidateQueries({ queryKey: ENDING });
  }, [open, client]);
  if (!accounts?.length) return null;
  const ids = accounts.map(({ id }) => id);
  return (
    <section
      aria-label={t.postTools.ending}
      className="border-b border-line px-3 py-4 md:px-0"
    >
      <h2 className="pb-2 text-sm font-semibold text-muted">
        {t.postTools.ending}
      </h2>
      <Scroller className={`${list} max-md:scroll-px-1.5`}>
        {accounts.map((account, index) => (
          <li key={account.id} className={cell}>
            <button
              type="button"
              className={item}
              aria-label={label(account.username, account.ring ?? "NEW")}
              onClick={() => openViewer({ kind: "bar", ids, index })}
            >
              <Photo
                name={account.username}
                mediaId={account.avatarMediaId}
                ring={account.ring}
              />
              <span className="w-full truncate text-center">
                {account.username}
              </span>
            </button>
          </li>
        ))}
      </Scroller>
    </section>
  );
}

// Навори ҳолат мисли постҳо: танҳо муаллиф онро мебинад (008-AC4, 008-AC5).
export function PendingStories() {
  const client = useQueryClient();
  const stories = usePendingStories().data?.stories;
  const count = useRef(0);
  useEffect(() => {
    if (!stories) return;
    if (stories.length < count.current) refreshStories(client);
    count.current = stories.length;
  }, [stories, client]);
  return stories?.map((story) => <Pending key={story.id} story={story} />);
}

function Pending({ story }: { story: Story }) {
  const t = useT();
  const failed = story.state === "FAILED";
  return (
    <div
      role="status"
      className="mx-4 my-3 flex flex-wrap items-center gap-3 rounded-xl bg-surface px-4 py-3 text-sm md:mx-0"
    >
      {failed ? (
        <CircleAlert className="size-5 text-danger-ink" aria-hidden />
      ) : (
        <LoaderCircle className="size-5 animate-spin" aria-hidden />
      )}
      <span className="min-w-0 flex-1">
        {failed ? t.stories.create.failed : t.stories.create.processing}
      </span>
      {failed && <FailedActions story={story} />}
    </div>
  );
}

export function FailedActions({
  story,
  onRetried,
  onDeleted,
}: {
  story: Story;
  onRetried?: () => void;
  onDeleted?: () => void;
}) {
  const t = useT();
  const fail = useFail();
  const retry = useRetryStory(story.media?.id);
  const remove = useDeleteStory();
  return (
    <>
      <Button
        pending={retry.isPending}
        onClick={() =>
          retry.mutate(undefined, { onError: fail, onSuccess: onRetried })
        }
      >
        {t.common.retry}
      </Button>
      <Button
        variant="secondary"
        pending={remove.isPending}
        onClick={() =>
          remove.mutate(story.id, { onError: fail, onSuccess: onDeleted })
        }
      >
        {t.stories.viewer.remove}
      </Button>
    </>
  );
}
