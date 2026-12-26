"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, LoaderCircle, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { Dialog as DialogPrimitive } from "radix-ui";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useMe } from "@/features/auth/session";
import { api, type ApiError } from "@/shared/api/client";
import { errorText } from "@/shared/i18n/errorText";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { returnFocus } from "@/shared/ui/returnFocus";
import {
  barAccounts,
  patchRing,
  ringAfter,
  useBar,
  type HighlightStories,
  type Story,
} from "./api";
import { StoryFrame } from "./StoryFrame";
import { StoryScreen } from "./StoryScreen";
import { closeViewer, useViewer, type Source } from "./viewerStore";

// Дар AppShell меистад. Саҳифаи дигар кушода шуд — тамошогар баста мешавад.
export function StoryViewer() {
  const source = useViewer((state) => state.source);
  const pathname = usePathname();
  useEffect(() => closeViewer, [pathname]);
  if (!source) return null;
  // Story-и дигар аз «Add Yours»: ҳолати тамошои пешина намемонад.
  const key = "id" in source ? source.id : source.kind;
  return <Viewer key={key} source={source} onClose={closeViewer} />;
}

export function Viewer({
  source,
  onClose,
}: {
  source: Source;
  onClose: () => void;
}) {
  const client = useQueryClient();
  // Тартиби навор ҳангоми тамошо иваз намешавад: дидашудаҳо ба охир намепаранд.
  useEffect(
    () => () => {
      for (const queryKey of [["stories", "bar"], ["profile"]])
        client.invalidateQueries({ queryKey });
    },
    [client],
  );
  return source.kind === "bar" ? (
    <BarSets source={source} onClose={onClose} />
  ) : (
    <StorySet source={source} onClose={onClose} />
  );
}

// Аз навор: баъди ҳисоби охирин Stories ҳисоби навбатӣ меояд, саҳифаи нави навор низ (008-AC25).
function BarSets({
  source,
  onClose,
}: {
  source: Extract<Source, { kind: "bar" }>;
  onClose: () => void;
}) {
  const bar = useBar();
  const [index, setIndex] = useState(source.index);
  const known = new Set(source.ids);
  const ids = [
    ...source.ids,
    ...barAccounts(bar.data)
      .map((account) => account.id)
      .filter((id) => !known.has(id)),
  ];
  const { hasNextPage, isFetching, isFetchNextPageError, fetchNextPage } = bar;
  const needMore =
    index >= ids.length - 2 &&
    hasNextPage &&
    !isFetching &&
    !isFetchNextPageError;
  useEffect(() => {
    if (needMore) fetchNextPage();
  }, [needMore, fetchNextPage]);
  const id = ids[index];
  return (
    <StorySet
      key={id}
      source={{ kind: "account", id }}
      onClose={onClose}
      onPrevious={index > 0 ? () => setIndex(index - 1) : undefined}
      onNext={index < ids.length - 1 ? () => setIndex(index + 1) : undefined}
    />
  );
}

type SetData = { stories: Story[]; name?: string };
const pathOf = (source: Source) =>
  source.kind === "account"
    ? `/stories/account/${source.id}`
    : source.kind === "highlight"
      ? `/highlights/${source.id}`
      : source.kind === "story"
        ? `/stories/${source.id}`
        : null;

function StorySet({
  source,
  onClose,
  onPrevious,
  onNext,
}: {
  source: Source;
  onClose: () => void;
  onPrevious?: () => void;
  onNext?: () => void;
}) {
  const t = useT();
  const me = useMe();
  const client = useQueryClient();
  const path = pathOf(source);
  const { data, error, isFetching, refetch } = useQuery<SetData, ApiError>({
    queryKey: ["story-set", path],
    queryFn: async () => {
      const result = await api<HighlightStories | SetData | Story>(path!);
      return "stories" in result ? result : { stories: [result] };
    },
    enabled: path !== null,
    staleTime: Infinity,
    gcTime: 0,
  });
  // Дида шудан, лайк ва ҷавоб ин ҷо мемонанд, то рӯйхати кушода аз нав бор нашавад.
  const [changed, setChanged] = useState<Record<string, Story>>({});
  const [index, setIndex] = useState<number | null>(null);
  const [round, setRound] = useState(0);
  const loaded = source.kind === "archive" ? source.stories : data?.stories;
  const stories = loaded?.map((story) => changed[story.id] ?? story);
  const isOwn = stories?.[0]?.author.id === me.id;
  const start = () => {
    if (source.kind === "archive")
      return Math.max(
        0,
        source.stories.findIndex((story) => story.id === source.startId),
      );
    if (source.kind !== "account" || isOwn || !loaded) return 0;
    return Math.max(
      0,
      loaded.findIndex((story) => !story.viewer.seen),
    );
  };
  const position = index ?? start();
  const story = stories?.[position];
  const go = (step: number) => {
    const next = position + step;
    if (stories && next >= 0 && next < stories.length) setIndex(next);
    else if (step > 0) (onNext ?? onClose)();
    else if (onPrevious) onPrevious();
    else {
      // Пеш аз якумин чизе нест: худи он аз аввал сар мешавад.
      setIndex(position);
      setRound(round + 1);
    }
  };
  const change = useCallback(
    (next: Story) => setChanged((old) => ({ ...old, [next.id]: next })),
    [],
  );
  // Ҳалқа дар саҳифаи зери тамошогар низ фавран иваз мешавад.
  const whole = source.kind === "account" && !isOwn && stories;
  const ring = whole ? ringAfter(whole) : null;
  const accountId = stories?.[0]?.author.id;
  useEffect(() => {
    if (ring && accountId) patchRing(client, accountId, ring);
  }, [ring, accountId, client]);

  const box = useRef<HTMLDivElement>(null);
  const [pressed, setPressed] = useState(0); // Space: Pause-и дастӣ
  const name = data?.name ?? story?.author.username;
  const gone = error?.status === 403 || error?.status === 404;
  return (
    <DialogPrimitive.Root open onOpenChange={(open) => !open && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          ref={box}
          tabIndex={-1}
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            box.current?.focus();
          }}
          onCloseAutoFocus={returnFocus}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1a1a1a] text-white outline-none"
          onKeyDown={(event) => {
            const target = event.target as HTMLElement;
            // Майдони матн ва равзанаи болоӣ тугмаҳои худро доранд.
            if (
              event.defaultPrevented ||
              !event.currentTarget.contains(target) ||
              target.matches("input, textarea")
            )
              return;
            if (event.key === "ArrowRight") go(1);
            else if (event.key === "ArrowLeft") go(-1);
            else if (event.key === " " && !target.closest("button, a"))
              setPressed((count) => count + 1);
            else return;
            event.preventDefault();
          }}
        >
          <DialogPrimitive.Title className="sr-only">
            {name ? t.stories.viewer.title(name) : t.stories.bar}
          </DialogPrimitive.Title>
          <div className="relative w-[min(100vw,calc(100dvh*9/16))] md:w-[min(100vw,calc((100dvh-32px)*9/16))]">
            {story ? (
              <StoryScreen
                key={`${story.id}-${round}`}
                story={story}
                count={stories!.length}
                index={position}
                title={data?.name}
                next={stories![position + 1]}
                highlightId={
                  source.kind === "highlight" && isOwn ? source.id : undefined
                }
                pressed={pressed}
                onChange={change}
                onStep={go}
                onClose={onClose}
              />
            ) : (
              <StoryFrame className="md:rounded-xl">
                <Middle>
                  {gone || stories ? (
                    <Gone onNext={() => (onNext ?? onClose)()} />
                  ) : error ? (
                    <>
                      <p role="alert">{errorText(t, error)}</p>
                      <Button
                        variant="secondary"
                        pending={isFetching}
                        onClick={() => refetch()}
                      >
                        {t.common.retry}
                      </Button>
                    </>
                  ) : (
                    <Loading />
                  )}
                </Middle>
                <Button
                  variant="ghost"
                  size="icon"
                  className="absolute top-2 right-1 z-30 text-white hover:bg-white/15"
                  aria-label={t.common.close}
                  onClick={onClose}
                >
                  <X aria-hidden="true" />
                </Button>
              </StoryFrame>
            )}
            <Arrow
              side="left"
              label={t.stories.viewer.previous}
              onClick={() => go(-1)}
            />
            <Arrow
              side="right"
              label={t.stories.viewer.next}
              onClick={() => go(1)}
            />
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

// Дар телефон пахши худи Story кор мекунад, тирча танҳо ҳангоми фокуси клавиатура намоён мешавад.
function Arrow({
  side,
  label,
  onClick,
}: {
  side: "left" | "right";
  label: string;
  onClick: () => void;
}) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={`absolute top-1/2 z-30 flex size-11 -translate-y-1/2 items-center justify-center max-md:pointer-events-none max-md:opacity-0 max-md:focus-visible:opacity-100 ${side === "left" ? "left-1 md:-left-14" : "right-1 md:-right-14"}`}
    >
      <span className="flex size-8 items-center justify-center rounded-full bg-white text-[#0c1014] shadow">
        <Icon className="size-5" aria-hidden="true" />
      </span>
    </button>
  );
}

export const Middle = ({ children }: { children: ReactNode }) => (
  <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-black/40 p-8 text-center">
    {children}
  </div>
);
export function Loading() {
  const t = useT();
  return (
    <LoaderCircle
      role="status"
      aria-label={t.stories.viewer.loading}
      className="size-9 animate-spin"
    />
  );
}
export function Gone({ onNext }: { onNext: () => void }) {
  const t = useT();
  return (
    <>
      <p role="alert">{t.stories.viewer.unavailable}</p>
      <Button variant="secondary" onClick={onNext}>
        {t.stories.viewer.next}
      </Button>
    </>
  );
}
