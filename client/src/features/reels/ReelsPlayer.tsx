"use client";

import { cn } from "cn";
import {
  Captions,
  CaptionsOff,
  ChevronDown,
  ChevronUp,
  Maximize,
  Minimize,
  PictureInPicture2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Comments, CommentsDialog } from "@/features/interactions/Comments";
import { setPaused, usePlayer } from "@/features/posts/playerStore";
import { LoadError } from "@/features/profile/LoadError";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { showToast } from "@/shared/ui/toast";
import { SafeLink } from "@/shared/ui/SafeLink";
import { TABS, useReel, useReelList, type Reel, type Tab } from "./api";
import { canMini, openMini } from "./MiniReel";
import { BOX, ReelSkeleton, ReelSlide, SLIDE } from "./ReelSlide";
import { useReels } from "./store";
import { useMedia } from "./useMedia";

const SEEK = 5;
const AHEAD = 3; // чанд Reel пеш аз охир қисми навбатӣ пурсида мешавад

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function ReelsPlayer({
  tab,
  start,
  single,
  onTab,
  onShow,
}: {
  tab: Tab;
  start: string | null;
  single: boolean; // Reel аз пайванд: он аввал меояд, баъд рӯйхат
  onTab: (tab: Tab) => void;
  onShow: (id: string) => void;
}) {
  const t = useT();
  const first = useReel(single ? start : null);
  const query = useReelList(tab);
  const gone = useReels((state) => state.gone);
  const wide = useMedia("(min-width: 64rem)");
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const goal = useRef<number | null>(null);
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [comments, setComments] = useState(false);
  const [full, setFull] = useState(false);
  const muted = usePlayer((state) => state.muted);
  const rate = usePlayer((state) => state.rate);
  const captions = usePlayer((state) => state.captions);
  // Firefox равзанаи хурдро бо фармон намекушояд, он ҷо тугма нест (R-169).
  const [mini, setMini] = useState(false);
  useEffect(() => setMini(canMini()), []);

  const listed = query.data?.pages.flatMap((page) => page.reels) ?? [];
  const reels = [
    ...new Map(
      [...(first.data ? [first.data] : []), ...listed].map(
        (reel) => [reel.id, reel] as const,
      ),
    ).values(),
  ].filter(({ id }) => !gone[id]);
  const [index, setIndex] = useState(() =>
    single
      ? 0
      : Math.max(
          0,
          reels.findIndex(({ id }) => id === start),
        ),
  );
  // Reel-и ҳазфшуда меравад, рӯйхат кӯтоҳ мешавад. Дар охир слайди паём ҳам ҳаст.
  const current = reels[index] as Reel | undefined;
  const last = reels.length; // слайди охир: анҷом, боркунӣ ё хато

  const waiting = single ? first.isPending : query.isPending;
  const lost =
    single &&
    start !== null &&
    !gone[start] &&
    (first.error?.status === 403 ||
      first.error?.status === 404 ||
      (first.data && first.data.kind !== "REEL"));

  useLayoutEffect(() => {
    if (list.current && index)
      list.current.scrollTop = index * list.current.clientHeight;
    // Танҳо дар оғоз: баъд худи корбар ҳаракат медиҳад.
  }, []);
  const { hasNextPage, isFetchingNextPage, isFetchNextPageError } = query;
  const { fetchNextPage } = query;
  const near = index >= reels.length - AHEAD;
  useEffect(() => {
    if (near && hasNextPage && !isFetchingNextPage && !isFetchNextPageError)
      fetchNextPage();
  }, [
    near,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    fetchNextPage,
  ]);
  const shown = current?.id;
  useEffect(() => {
    if (shown && !lost) onShow(shown);
    // onShow ҳар дафъа нав аст, вале танҳо ивази Reel муҳим аст.
  }, [shown, lost]);
  useEffect(() => {
    const change = () => setFull(document.fullscreenElement === root.current);
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, []);

  const go = (step: number) => {
    const box = list.current;
    if (!box) return;
    const next = Math.min(last, Math.max(0, (goal.current ?? index) + step));
    goal.current = next;
    box.scrollTo({
      top: next * box.clientHeight,
      behavior: calm() ? "instant" : "smooth",
    });
  };
  const toggleFull = () => {
    if (document.fullscreenElement) return void document.exitFullscreen();
    if (root.current?.requestFullscreen)
      return void root.current.requestFullscreen().catch(() => {});
    // Safari-и iPhone танҳо худи видеоро ба экрани пурра мебарад.
    (
      video.current as { webkitEnterFullscreen?: () => void } | null
    )?.webkitEnterFullscreen?.();
  };
  const toggleSound = () =>
    usePlayer.setState(({ muted }) => ({ muted: !muted }));

  // Тугмаҳои компютер (010-AC7). Дар майдони матн, меню ва равзана кор намекунанд.
  const swallow = useRef(false); // Firefox тугмаро ҳангоми сар додани Space пахш мекунад
  const tabbed = useRef(false); // фокус бо Tab омадааст, на бо мушак
  const keys = useRef<(event: KeyboardEvent) => void>(() => {});
  keys.current = (event) => {
    if (event.key === "Tab") tabbed.current = true;
    const target = event.target as HTMLElement;
    if (
      event.defaultPrevented ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      target.closest?.(
        "input:not([type=range]), textarea, select, [contenteditable], [role=dialog], [role=menu]",
      )
    )
      return;
    const element = video.current;
    const seek = (by: number) => {
      if (element)
        element.currentTime = Math.min(
          Math.max(0, element.duration - 0.1),
          Math.max(0, element.currentTime + by),
        );
    };
    const act = {
      ArrowDown: () => go(1),
      ArrowUp: () => go(-1),
      ArrowLeft: () => seek(-SEEK),
      ArrowRight: () => seek(SEEK),
      Space: () => {
        if (current)
          setPaused(
            current.id,
            !(usePlayer.getState().paused[current.id] ?? false),
          );
      },
      KeyM: toggleSound,
      KeyF: toggleFull,
      Escape: () => setComments(false),
    }[event.code];
    if (!act) return;
    // Тугмае, ки бо Tab интихоб шудааст, бо Space кори худро мекунад.
    if (
      event.code === "Space" &&
      tabbed.current &&
      target.matches?.("button:not([data-surface]), a")
    )
      return;
    event.preventDefault();
    swallow.current = event.code === "Space";
    if (
      event.repeat &&
      event.code !== "ArrowLeft" &&
      event.code !== "ArrowRight"
    )
      return;
    act();
  };
  useEffect(() => {
    const listen = (event: KeyboardEvent) => keys.current(event);
    const press = () => {
      tabbed.current = false;
    };
    const release = (event: KeyboardEvent) => {
      if (event.code !== "Space" || !swallow.current) return;
      swallow.current = false;
      event.preventDefault();
    };
    window.addEventListener("keydown", listen);
    window.addEventListener("keyup", release, true);
    window.addEventListener("pointerdown", press, true);
    return () => {
      window.removeEventListener("keydown", listen);
      window.removeEventListener("keyup", release, true);
      window.removeEventListener("pointerdown", press, true);
    };
  }, []);

  if (lost) return <Unavailable />;
  if (waiting) return <ReelSkeleton />;
  const error = single ? first.error : query.error;
  if (!reels.length && error)
    return (
      <Centre>
        <LoadError
          error={error}
          pending={first.isFetching || query.isFetching}
          onRetry={() => (single ? first.refetch() : query.refetch())}
        />
      </Centre>
    );
  const round =
    "size-11 bg-secondary text-ink hover:bg-line disabled:opacity-40 max-md:hidden";
  return (
    <div className="flex [--reel:min(calc((100dvh-32px)*0.5625),calc(100%-144px))]">
      <div
        ref={root}
        data-reels
        className="relative h-dvh min-w-0 flex-1 bg-bg max-md:bg-black"
        // Равзана болои экрани пурра намоён намешавад, пас аввал аз он мебароем.
        onClickCapture={({ target }) => {
          if (
            document.fullscreenElement &&
            (target as Element).closest("[aria-haspopup=dialog]")
          )
            document.exitFullscreen();
        }}
      >
        {/* Танҳо дар телефон. Дар компютер мисли Instagram видео тоза аст: садо дар худи видео, экрани пурра бо F. */}
        <div className="absolute inset-x-0 top-0 z-30 md:hidden">
          <div className="flex items-center justify-between gap-1 bg-linear-to-b from-black/55 to-transparent px-1 pb-3 text-white">
            <div role="group" aria-label={t.reels.title} className="flex">
              {TABS.map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={tab === name}
                  onClick={() => onTab(name)}
                  className={cn(
                    "h-11 px-2 text-[15px] font-semibold drop-shadow-md",
                    tab === name
                      ? "text-white"
                      : "text-white/65 hover:text-white",
                  )}
                >
                  {t.reels.tabs[name]}
                </button>
              ))}
            </div>
            {current && (
              <div className="flex">
                {current.reel.hasSubtitles && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-white hover:bg-white/20"
                    aria-label={
                      captions
                        ? t.reelExtras.subtitles.off
                        : t.reelExtras.subtitles.on
                    }
                    onClick={() => usePlayer.setState({ captions: !captions })}
                  >
                    {captions ? (
                      <Captions className="size-5" aria-hidden="true" />
                    ) : (
                      <CaptionsOff className="size-5" aria-hidden="true" />
                    )}
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-sm font-bold text-white hover:bg-white/20"
                  aria-label={t.reelExtras.playSpeed(rate)}
                  onClick={() =>
                    usePlayer.setState({ rate: rate === 1 ? 2 : 1 })
                  }
                >
                  {rate}x
                </Button>
                {mini && ["PUBLISHED", "ARCHIVED"].includes(current.state) && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-white hover:bg-white/20"
                    aria-label={t.reelExtras.mini}
                    onClick={() =>
                      openMini(current, video.current?.currentTime ?? 0).catch(
                        () => showToast(t.reelExtras.miniFailed),
                      )
                    }
                  >
                    <PictureInPicture2 className="size-5" aria-hidden="true" />
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-white hover:bg-white/20"
                  aria-label={muted ? t.posts.soundOn : t.posts.soundOff}
                  onClick={toggleSound}
                >
                  {muted ? (
                    <VolumeX className="size-5" aria-hidden="true" />
                  ) : (
                    <Volume2 className="size-5" aria-hidden="true" />
                  )}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-white hover:bg-white/20"
                  aria-label={
                    full ? t.posts.exitFullScreen : t.posts.fullScreen
                  }
                  onClick={toggleFull}
                >
                  {full ? (
                    <Minimize className="size-5" aria-hidden="true" />
                  ) : (
                    <Maximize className="size-5" aria-hidden="true" />
                  )}
                </Button>
              </div>
            )}
          </div>
        </div>
        <h1 className="sr-only">{t.reels.title}</h1>
        <div
          ref={list}
          data-list
          className="flex h-full [container:reels/size] snap-y snap-mandatory flex-col overflow-x-hidden overflow-y-auto overscroll-contain [overflow-anchor:none] [scrollbar-width:none]"
          onScroll={({ currentTarget }) => {
            const { scrollTop, clientHeight } = currentTarget;
            if (clientHeight) setIndex(Math.round(scrollTop / clientHeight));
            clearTimeout(settle.current);
            settle.current = setTimeout(() => (goal.current = null), 150);
          }}
        >
          {reels.map((reel, i) => (
            <ReelSlide
              key={reel.id}
              reel={reel}
              active={i === index}
              near={Math.abs(i - index) <= 1}
              videoRef={video}
              onSound={toggleSound}
              onComments={() => setComments(!comments)}
            />
          ))}
          {/* Калид бо Reel-ҳои нав иваз мешавад: вагарна браузер слайди охирро нигоҳ дошта, аз онҳо мегузарад. */}
          <End
            key={query.isPending || hasNextPage ? reels.length : "end"}
            tab={tab}
            empty={!reels.length}
            onAgain={() => onTab(tab)}
            loading={query.isPending || hasNextPage}
            error={
              isFetchNextPageError || (!query.data && query.error) ? (
                <LoadError
                  error={query.error!}
                  pending={query.isFetching}
                  onRetry={() =>
                    query.data ? fetchNextPage() : query.refetch()
                  }
                />
              ) : null
            }
          />
        </div>
        <div className="absolute top-1/2 right-6 z-30 flex -translate-y-1/2 flex-col gap-4 max-md:hidden">
          <Button
            variant="ghost"
            size="icon"
            className={round}
            aria-label={t.reels.previous}
            disabled={index === 0}
            onClick={() => go(-1)}
          >
            <ChevronUp aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className={round}
            aria-label={t.reels.next}
            disabled={index >= last}
            onClick={() => go(1)}
          >
            <ChevronDown aria-hidden="true" />
          </Button>
        </div>
      </div>
      {comments &&
        current &&
        (wide ? (
          <aside
            aria-label={t.interactions.comments}
            data-covers-dock
            className="flex h-dvh w-90 shrink-0 flex-col border-l border-line"
          >
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-line pr-2 pl-4">
              <h2 className="font-semibold">{t.interactions.comments}</h2>
              <Button
                variant="ghost"
                size="icon"
                aria-label={t.common.close}
                onClick={() => setComments(false)}
              >
                <X aria-hidden="true" />
              </Button>
            </div>
            <Comments
              key={current.id}
              post={current}
              className="min-h-0 flex-1"
            />
          </aside>
        ) : (
          <CommentsDialog post={current} onClose={() => setComments(false)} />
        ))}
    </div>
  );
}

const Centre = ({ children }: { children: ReactNode }) => (
  <div className="flex min-h-dvh flex-col items-center justify-center gap-3 p-6 text-center">
    {children}
  </div>
);

function Unavailable() {
  const t = useT();
  return (
    <Centre>
      <h1 className="text-xl font-semibold">{t.reels.unavailable}</h1>
      <p className="text-muted">{t.reels.unavailableHint}</p>
      <Button asChild variant="secondary" size="profile" className="mt-4">
        <SafeLink href="/reels">{t.reels.toReels}</SafeLink>
      </Button>
    </Centre>
  );
}

// Слайди охир: боз меояд, хато, анҷом ё бахши холӣ.
function End({
  tab,
  empty,
  loading,
  error,
  onAgain,
}: {
  tab: Tab;
  empty: boolean;
  loading: boolean;
  error: ReactNode;
  onAgain: () => void;
}) {
  const t = useT();
  return (
    <div className={SLIDE}>
      <div className={BOX}>
        <div className="flex size-full flex-col items-center justify-center gap-3 bg-[#111] p-8 text-center text-white md:rounded-lg">
          {error ??
            (loading ? (
              <div
                data-skeleton
                className="size-full animate-pulse rounded-lg bg-[#1c1e21]"
              />
            ) : empty ? (
              <>
                <p role="status" className="text-xl font-bold">
                  {t.reels.empty[tab]}
                </p>
                <p className="text-sm text-white/70">
                  {t.reels.emptyHint[tab]}
                </p>
                <Button asChild size="profile" className="mt-2">
                  <SafeLink href="/create/reel">{t.reels.make}</SafeLink>
                </Button>
              </>
            ) : (
              <>
                <p role="status" className="text-xl font-bold">
                  {t.reels.end}
                </p>
                <Button
                  variant="secondary"
                  size="profile"
                  className="mt-2"
                  onClick={onAgain}
                >
                  {t.reels.again}
                </Button>
              </>
            ))}
        </div>
      </div>
    </div>
  );
}
