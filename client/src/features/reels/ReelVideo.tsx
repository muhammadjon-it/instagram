"use client";

import { LoaderCircle, Play } from "lucide-react";
import { useEffect, useRef, useState, type RefObject } from "react";
import { useMe } from "@/features/auth/session";
import { useLikePost } from "@/features/interactions/api";
import { BigHeart, SHOWN } from "@/features/interactions/DoubleTapLike";
import { setPaused, usePlayer } from "@/features/posts/playerStore";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import type { Reel } from "./api";
import { closeMini } from "./MiniReel";
import { SubtitleLine } from "./Subtitles";
import { useReelCreate } from "./create/reelStore";
import { usePageVisible } from "./useMedia";
import { useWatch } from "./useWatch";

const TAP = 250;

// active: Reel-и ҷорӣ, танҳо он мехонад. Ҳамсояҳо файлро пешакӣ бор мекунанд (010-AC8).
export function ReelVideo({
  reel,
  active,
  ahead,
  videoRef,
}: {
  reel: Reel;
  active: boolean;
  ahead: boolean;
  videoRef?: RefObject<HTMLVideoElement | null>;
}) {
  const t = useT();
  const me = useMe();
  const own = useRef<HTMLVideoElement>(null);
  const video = videoRef ?? own;
  const [media] = reel.media;
  const { id } = reel;
  const like = useLikePost(reel);
  const muted = usePlayer((state) => state.muted);
  const rate = usePlayer((state) => state.rate);
  const captions = usePlayer((state) => state.captions);
  const paused = usePlayer((state) => state.paused[id] ?? false);
  const visible = usePageVisible();
  const creating = useReelCreate((state) => state.open);
  const watch = useWatch(
    id,
    reel.authorId !== me.id && reel.state === "PUBLISHED",
  );
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [waiting, setWaiting] = useState(false);
  const [time, setTime] = useState(0);
  const [heart, setHeart] = useState(0);
  const tap = useRef<ReturnType<typeof setTimeout>>(undefined);
  const run = active && visible && !paused && !failed && !creating;
  const running = useRef(run);
  running.current = run;
  const duration = (media.durationMs ?? 0) / 1000;

  useEffect(() => {
    if (video.current) video.current.muted = muted;
  }, [muted, attempt, video]);
  // Браузер баландии овозро худаш нигоҳ медорад (preservesPitch).
  useEffect(() => {
    if (video.current) video.current.playbackRate = rate;
  }, [rate, attempt, video]);
  useEffect(() => {
    const element = video.current;
    if (!element) return;
    if (!run) return element.pause();
    element.play().catch((error: DOMException) => {
      // Браузер садоро бе пахши корбар манъ кард: бе садо сар мешавад, тугмаи садо намоён аст.
      if (error.name !== "NotAllowedError" || element.muted) return;
      usePlayer.setState({ muted: true });
      element.muted = true;
      element.play().catch(() => {});
    });
  }, [run, attempt, video]);
  // Аз Reel гузаштанд: тамошо тамом, дафъаи дигар аз аввал.
  const { finish } = watch;
  useEffect(() => {
    if (active) return;
    finish();
    if (video.current) video.current.currentTime = 0;
    setTime(0);
  }, [active, finish, video]);
  useEffect(() => () => clearTimeout(tap.current), []);
  useEffect(() => {
    if (!heart) return;
    const timer = setTimeout(() => setHeart(0), SHOWN);
    return () => clearTimeout(timer);
  }, [heart]);

  // Як пахш: таваққуф ё давом. Ду пахш: лайк, лайки мавҷуда намеравад (010-AC6).
  const press = (byKeyboard: boolean) => {
    const toggle = () =>
      setPaused(id, !(usePlayer.getState().paused[id] ?? false));
    if (byKeyboard) return toggle();
    if (tap.current) {
      clearTimeout(tap.current);
      tap.current = undefined;
      setHeart(Date.now());
      if (!reel.viewer.liked && reel.state === "PUBLISHED") like();
      return;
    }
    tap.current = setTimeout(() => {
      tap.current = undefined;
      toggle();
    }, TAP);
  };
  const seek = (next: number) => {
    if (video.current) video.current.currentTime = next;
    watch.seek(next);
    setTime(next);
  };

  if (failed)
    return (
      <div className="flex size-full flex-col items-center justify-center gap-4 bg-black text-white">
        <p role="alert">{t.posts.videoFailed}</p>
        <Button
          variant="secondary"
          onClick={() => {
            setFailed(false);
            setAttempt(attempt + 1);
          }}
        >
          {t.common.retry}
        </Button>
      </div>
    );
  // Видеои амудӣ дар телефон экранро пур мекунад, дигарон пурра намоён мемонанд.
  const tall = (media.width ?? 9) / (media.height ?? 16) < 0.65;
  return (
    <>
      <video
        key={attempt}
        ref={video}
        data-video={id}
        src={media.url}
        poster={media.poster}
        muted
        playsInline
        preload={active || ahead ? "auto" : "metadata"}
        className={`size-full ${tall ? "object-cover" : "object-contain"}`}
        onPlaying={(event) => {
          setWaiting(false);
          closeMini();
          watch.start(event.currentTarget.currentTime);
        }}
        onWaiting={() => setWaiting(true)}
        onCanPlay={() => setWaiting(false)}
        onPause={(event) => {
          watch.send();
          // Мо онро нигоҳ надоштаем: тугмаи телефон ё браузер боздошт, худкор сар намешавад.
          if (running.current && !document.hidden && !event.currentTarget.ended)
            setPaused(id, true);
        }}
        onTimeUpdate={(event) => {
          setTime(event.currentTarget.currentTime);
          watch.tick(event.currentTarget.currentTime);
        }}
        onEnded={(event) => {
          // Такрор тамошои нав аст, барои ҳамин loop истифода намешавад.
          const element = event.currentTarget;
          watch.tick(element.duration);
          watch.finish();
          element.currentTime = 0;
          if (running.current) element.play().catch(() => {});
        }}
        onError={() => setFailed(true)}
      />
      <button
        type="button"
        data-surface
        aria-label={paused ? t.posts.play : t.posts.pause}
        className="absolute inset-0 -outline-offset-4 touch-manipulation"
        onClick={(event) => press(event.detail === 0)}
      >
        {paused && active && (
          <span className="absolute inset-0 m-auto flex size-18 items-center justify-center rounded-full bg-black/50 text-white">
            <Play className="size-8 fill-white" aria-hidden="true" />
          </span>
        )}
        {waiting && run && (
          <LoaderCircle
            className="absolute inset-0 m-auto size-10 animate-spin text-white"
            aria-hidden="true"
          />
        )}
        {heart > 0 && <BigHeart key={heart} />}
      </button>
      <SubtitleLine
        id={id}
        time={time}
        enabled={reel.reel.hasSubtitles && captions && active}
      />
      <div className="group/time absolute inset-x-0 bottom-0 z-20 max-md:bottom-20 flex h-6 items-end transition-opacity md:opacity-0 md:group-hover/reel:opacity-100 md:has-focus-visible:opacity-100 has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-white">
        <div
          className="h-0.5 w-full bg-white/35 group-hover/time:h-1"
          aria-hidden="true"
        >
          <div
            className="h-full bg-white"
            style={{ width: `${duration ? (time / duration) * 100 : 0}%` }}
          />
        </div>
        <input
          type="range"
          aria-label={t.posts.time}
          aria-valuetext={`${Math.floor(time)} / ${Math.floor(duration)}`}
          min={0}
          max={duration || 1}
          step={0.1}
          value={Math.min(time, duration || 1)}
          className="absolute inset-0 w-full cursor-pointer opacity-0"
          onChange={(event) => seek(Number(event.target.value))}
        />
      </div>
    </>
  );
}
