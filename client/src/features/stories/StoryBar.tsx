"use client";

import { CircleAlert, LoaderCircle, Plus } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { useMe } from "@/features/auth/session";
import { useFail } from "@/features/interactions/api";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";
import {
  barAccounts,
  refreshStories,
  useBar,
  useDeleteStory,
  usePendingStories,
  useRetryStory,
  type Story,
} from "./api";
import { openComposer } from "./composerStore";
import { RingAvatar, useRingLabel } from "./StoryRing";
import { openViewer } from "./viewerStore";

const item =
  "flex w-20 flex-col items-center gap-1 rounded-xl py-1 text-xs outline-offset-0";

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
  const accounts = barAccounts(data);
  const ids = accounts.map(({ id }) => id);
  return (
    <section aria-label={t.stories.bar} className="border-b border-line">
      <ul className="flex overflow-x-auto px-2 py-3 [scrollbar-width:thin] md:px-0">
        <li className="relative shrink-0">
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
        {accounts.map((account, index) => (
          <li key={account.id} className="shrink-0">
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
              <span className="w-full truncate text-center">
                {account.username}
              </span>
            </button>
          </li>
        ))}
        {query.hasNextPage && (
          <li className="w-16 shrink-0">
            <LoadMore query={query} />
          </li>
        )}
      </ul>
    </section>
  );
}
const plus =
  "absolute top-13 right-1.5 flex size-6 items-center justify-center rounded-full border-2 border-bg bg-primary text-white";

// Ҷойи якхела бо ҳалқа ва бе он: 68px.
const Photo = (props: Omit<Parameters<typeof RingAvatar>[0], "className">) => (
  <span className="flex size-17 items-center justify-center">
    <RingAvatar {...props} className="size-15 text-2xl" />
  </span>
);

const BarSkeleton = () => (
  <div
    data-skeleton
    className="flex gap-3 overflow-hidden border-b border-line px-3 py-4"
  >
    {[1, 2, 3, 4, 5, 6].map((key) => (
      <div key={key} className="flex w-17 shrink-0 flex-col items-center gap-2">
        <Skeleton className="size-17 rounded-full" />
        <Skeleton className="h-3 w-14" />
      </div>
    ))}
  </div>
);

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
