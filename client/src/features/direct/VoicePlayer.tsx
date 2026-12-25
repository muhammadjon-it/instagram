"use client";

import { cn } from "cn";
import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/shared/i18n/LocaleProvider";

export const clock = (ms: number) => {
  const seconds = Math.round(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

let current: HTMLAudioElement | null = null;

// Play/Pause ва давомнокӣ. Ду овоз ҳамзамон намехонанд.
export function VoicePlayer({
  src,
  durationMs,
  own,
  className,
}: {
  src: string;
  durationMs: number | null;
  own: boolean;
  className?: string;
}) {
  const t = useT();
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState(0);
  const total = durationMs ?? 0;
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const tick = () => {
      setAt((audio.current?.currentTime ?? 0) * 1000);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);
  const Icon = playing ? Pause : Play;
  return (
    <div
      className={cn(
        "flex h-12 w-59 max-w-full items-center gap-2 pr-3 pl-1",
        own ? "bg-primary text-white" : "bg-secondary",
        className,
      )}
    >
      <button
        type="button"
        aria-label={playing ? t.direct.voice.pause : t.direct.voice.play}
        className="flex size-11 shrink-0 items-center justify-center rounded-full"
        onClick={() => {
          const element = audio.current!;
          if (playing) return element.pause();
          if (current !== element) current?.pause();
          current = element;
          element.play().catch(() => setPlaying(false));
        }}
      >
        <Icon className="size-5 fill-current" aria-hidden="true" />
      </button>
      <input
        type="range"
        min={0}
        max={Math.max(1, total)}
        step={100}
        value={Math.min(at, total)}
        aria-label={t.direct.voice.position}
        aria-valuetext={`${clock(at)} / ${clock(total)}`}
        onChange={(event) => {
          const value = Number(event.target.value);
          setAt(value);
          audio.current!.currentTime = value / 1000;
        }}
        className="h-1 min-w-0 flex-1 cursor-pointer accent-current"
      />
      <span className="w-8 shrink-0 text-right text-xs tabular-nums">
        {clock(playing || at ? Math.max(0, total - at) : total)}
      </span>
      <audio
        ref={audio}
        src={src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setAt(0);
        }}
      />
    </div>
  );
}
