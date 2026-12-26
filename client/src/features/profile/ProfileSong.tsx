"use client";

import { Music2, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Audio as Track } from "@/features/posts/api";
import { stopAudio } from "@/features/reels/audioPlayer";
import { audioTitle } from "@/features/reels/audioTitle";
import { useT } from "@/shared/i18n/LocaleProvider";
import { showToast } from "@/shared/ui/toast";

export type Song = { audio: Track; startMs: number; endMs: number };

// Танҳо баъди пахш, дар охири порча ва ҳангоми баромадан аз профил меистад (019-AC7).
export function ProfileSong({ song }: { song: Song }) {
  const t = useT();
  const player = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const element = player.current;
    return () => element?.pause();
  }, []);
  const name = audioTitle(t, song.audio);
  const toggle = () => {
    const element = player.current;
    if (!element) return;
    if (playing) return element.pause();
    stopAudio();
    element.currentTime = song.startMs / 1000;
    element.play().catch(() => showToast(t.reels.audio.failed, "error"));
  };
  const Icon = playing ? Pause : Play;
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={
        playing ? t.reels.audio.pauseNamed(name) : t.reels.audio.playNamed(name)
      }
      className="flex min-h-8 max-w-full items-center gap-1.5 self-start rounded-full bg-surface px-3 text-sm hover:bg-line"
    >
      <Icon className="size-3.5 shrink-0 fill-current" aria-hidden="true" />
      <Music2 className="size-3.5 shrink-0" aria-hidden="true" />
      <span className="truncate">{name}</span>
      <audio
        ref={player}
        src={song.audio.url}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(event) => {
          if (event.currentTarget.currentTime * 1000 >= song.endMs)
            event.currentTarget.pause();
        }}
      />
    </button>
  );
}
