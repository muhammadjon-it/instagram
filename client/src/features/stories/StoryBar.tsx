"use client";

import {
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  LoaderCircle,
  Plus,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useMe } from "@/features/auth/session";
import { useFail } from "@/features/interactions/api";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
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
import { RingAvatar, useRingLabel } from "./StoryRing";
import { openViewer, useViewer } from "./viewerStore";

const item =
  "flex w-full flex-col items-center gap-1 rounded-xl py-1 text-xs -outline-offset-2";
const cell = "w-21.75 shrink-0 snap-start";
// Доира 87px ва фосила 17px. Бари қатор ҳамеша шумораи пурраи доираҳост (то 6, 607px): дар канор нимбурида намемонад.
const row = "mx-auto w-[min(607px,round(down,100%-3px,104px)-17px)] pt-2 pb-4";
const list = "flex gap-4.25";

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
    <section aria-label={t.stories.bar} className={row}>
      <Scroller>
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

// Тирчаҳо: чап дар аввал ва рост дар охир нестанд. Дар телефон ангушт кифоя аст.
function Scroller({ children }: { children: ReactNode }) {
  const t = useT();
  const ref = useRef<HTMLUListElement>(null);
  const [edge, setEdge] = useState({ start: true, end: true });
  const measure = useCallback(() => {
    const { scrollLeft, clientWidth, scrollWidth } = ref.current!;
    const start = scrollLeft < 2;
    const end = scrollLeft + clientWidth > scrollWidth - 2;
    setEdge((old) =>
      old.start === start && old.end === end ? old : { start, end },
    );
  }, []);
  useEffect(() => {
    const observer = new ResizeObserver(measure);
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, [measure]);
  // Рӯйхат дароз шуд: саҳифаи навбатӣ омад.
  useEffect(measure, [children, measure]);
  const go = (side: number) =>
    ref.current!.scrollBy({ left: side * (ref.current!.clientWidth + 17) });
  const arrow =
    "absolute top-11.75 z-10 flex size-6 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[#0c1014] shadow-md hover:bg-white/85 [@media(hover:none)]:hidden";
  return (
    <div className="relative">
      <ul
        ref={ref}
        onScroll={measure}
        className={`${list} snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] motion-safe:scroll-smooth`}
      >
        {children}
      </ul>
      {!edge.start && (
        <button
          type="button"
          data-stories-arrow="previous"
          aria-label={t.stories.back}
          onClick={() => go(-1)}
          className={`${arrow} -left-3`}
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
        </button>
      )}
      {!edge.end && (
        <button
          type="button"
          data-stories-arrow="next"
          aria-label={t.stories.forward}
          onClick={() => go(1)}
          className={`${arrow} -right-3`}
        >
          <ChevronRight className="size-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
const plus =
  "absolute top-16.75 right-0.5 flex size-6 items-center justify-center rounded-full border-2 border-bg bg-primary text-white";

// Ҷойи якхела бо ҳалқа ва бе он: 87px.
const Photo = (props: Omit<Parameters<typeof RingAvatar>[0], "className">) => (
  <span className="flex size-21.75 items-center justify-center">
    <RingAvatar {...props} className="size-18.75 text-2xl" width="p-[3px]" />
  </span>
);

export const BarSkeleton = () => (
  <div data-skeleton className={`${row} ${list} overflow-hidden`}>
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
      <Scroller>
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
