"use client";

import { cn } from "cn";
import {
  Maximize,
  Minimize,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useMe } from "@/features/auth/session";
import { useWatch } from "@/features/reels/useWatch";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import type { Post } from "./api";
import { setPaused, usePlayer, watchVideo } from "./playerStore";

// Навори вақт танҳо бо муш, фокус ё таваққуф намоён мешавад, тугмаи садо ҳамеша.
const control = "text-white hover:bg-white/20";
const bar =
  "absolute inset-x-0 bottom-0 flex items-center gap-1 bg-linear-to-t from-black/70 pr-12.5 pl-1 transition-opacity duration-150 group-hover/video:opacity-100 focus-within:opacity-100";

// active: слайди ҷорӣ. near: слайди ҷорӣ ё ҳамсоя, танҳо онҳо файлро бор мекунанд.
// watched: пости як видео ё Reel, ки ҳар оғози навозишаш тамошо аст (R-023).
export function VideoPlayer({
  id,
  src,
  label,
  active,
  near,
  watched,
  silent = false,
}: {
  id: string;
  src: string;
  label: string;
  active: boolean;
  near: boolean;
  watched?: Post;
  silent?: boolean; // муаллиф садоро хомӯш кардааст (018-AC13)
}) {
  const t = useT();
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [full, setFull] = useState(false);
  const muted = usePlayer((state) => state.muted) || silent;
  const allowed = usePlayer(
    (state) => state.current === id && !state.paused[id],
  );
  const stopped = usePlayer((state) => Boolean(state.paused[id]));
  const run = active && allowed && !failed;
  const me = useMe();
  const { finish, ...watch } = useWatch(
    watched?.id ?? "",
    watched?.state === "PUBLISHED" && watched.authorId !== me.id,
  );
  const chosen = usePlayer((state) => state.current === id);
  // Видео аз маркази экран рафт: дафъаи дигар тамошои нав аст. Варақаи пинҳон не.
  useEffect(() => {
    if (!chosen && !document.hidden) finish();
  }, [chosen, finish]);

  useEffect(() => {
    if (active && box.current) return watchVideo(id, box.current);
  }, [active, id]);
  useEffect(() => {
    if (video.current) video.current.muted = muted;
  }, [muted, near, attempt]);
  useEffect(() => {
    const element = video.current;
    if (!element) return;
    if (run) element.play().catch(() => {});
    else element.pause();
  }, [run, near, attempt]);
  useEffect(() => {
    const change = () => setFull(document.fullscreenElement === box.current);
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, []);

  const toggle = () => {
    setPaused(id, playing);
    // Агар видеоро браузер ё телефон боздошта бошад, ҳолати мо иваз намешавад.
    if (!playing) video.current?.play().catch(() => {});
  };
  const toggleFull = () => {
    if (document.fullscreenElement) return void document.exitFullscreen();
    if (box.current?.requestFullscreen)
      return void box.current.requestFullscreen().catch(() => {});
    // Safari-и iPhone танҳо худи видеоро ба экрани пурра мебарад.
    (
      video.current as { webkitEnterFullscreen?: () => void } | null
    )?.webkitEnterFullscreen?.();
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
  return (
    <div
      ref={box}
      role="group"
      aria-label={label}
      className="group/video relative size-full bg-black"
    >
      <video
        key={attempt}
        ref={video}
        src={near ? src : undefined}
        muted
        // Дар карусел такрор ҳисоб намешавад, онро худи браузер мекунад.
        loop={!watched}
        playsInline
        preload="metadata"
        className="size-full object-contain"
        onClick={toggle}
        onPlay={() => setPlaying(true)}
        onPlaying={(event) => watch.start(event.currentTarget.currentTime)}
        onPause={(event) => {
          // Дар охири видео навозиш худаш аз аввал сар мешавад.
          if (event.currentTarget.ended && run) return;
          setPlaying(false);
          watch.send();
          // Мо онро нигоҳ надоштаем: тугмаи телефон ё браузер боздошт, худкор сар намешавад.
          if (run && !document.hidden) setPaused(id, true);
        }}
        onTimeUpdate={(event) => {
          setTime(event.currentTarget.currentTime);
          watch.tick(event.currentTarget.currentTime);
        }}
        onEnded={(event) => {
          // Такрор тамошои нав аст, барои ҳамин loop истифода намешавад.
          const element = event.currentTarget;
          watch.tick(element.duration);
          finish();
          element.currentTime = 0;
          if (run) element.play().catch(() => {});
        }}
        onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
        onError={() => near && setFailed(true)}
      />
      {stopped && !playing && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
        >
          <Play className="size-18 fill-white text-white drop-shadow-lg" />
        </span>
      )}
      <div className={cn(bar, playing && "opacity-0")}>
        <Button
          variant="ghost"
          size="icon"
          className={control}
          aria-label={playing ? t.posts.pause : t.posts.play}
          onClick={toggle}
        >
          {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
        </Button>
        <input
          type="range"
          aria-label={t.posts.time}
          aria-valuetext={`${Math.floor(time)} / ${Math.floor(duration)}`}
          min={0}
          max={duration || 1}
          step={0.1}
          value={time}
          className="h-11 min-w-0 flex-1 accent-white"
          onKeyDown={(event) => event.stopPropagation()}
          onChange={(event) => {
            const next = Number(event.target.value);
            if (video.current) video.current.currentTime = next;
            watch.seek(next);
            setTime(next);
          }}
        />
        <Button
          variant="ghost"
          size="icon"
          className={control}
          aria-label={full ? t.posts.exitFullScreen : t.posts.fullScreen}
          onClick={toggleFull}
        >
          {full ? <Minimize aria-hidden /> : <Maximize aria-hidden />}
        </Button>
      </div>
      {silent || (
        <Button
          variant="ghost"
          size="icon"
          className="absolute right-[5px] bottom-[5px] text-white hover:bg-transparent"
          aria-label={muted ? t.posts.soundOn : t.posts.soundOff}
          onClick={() => usePlayer.setState({ muted: !muted })}
        >
          <span className="flex size-7 items-center justify-center rounded-full bg-[#25292e] [&_svg]:size-3">
            {muted ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}
          </span>
        </Button>
      )}
    </div>
  );
}
