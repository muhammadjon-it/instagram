"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/shared/i18n/LocaleProvider";
import { stopAudio } from "../audioPlayer";
import { clipAt, clipLength } from "./clips";
import { useReelCreate } from "./reelStore";

const COLORS = { CUT: "transparent", BLACK: "black", WHITE: "white" };

// Клипҳо паси ҳам, бо суръат ва гузариши худ (022-AC1, AC2). Видеои тайёрро сервер месозад.
export function ClipsPreview() {
  const t = useT();
  const s = useReelCreate();
  const { clips, look, audio, coverFile, phase } = s;
  const video = useRef<HTMLVideoElement>(null);
  const sound = useRef<HTMLAudioElement>(null);
  const veil = useRef<HTMLSpanElement>(null);
  const [playing, setPlaying] = useState(false);
  const [index, setIndex] = useState(0);
  const from = useRef<number | null>(null); // лаҳзаи дохили клип, агар на аз аввал
  const clip = clips[Math.min(index, clips.length - 1)];

  const stop = () => {
    video.current?.pause();
    sound.current?.pause();
    setPlaying(false);
  };
  const next = () => setIndex((now) => (now + 1) % clips.length);
  useEffect(() => {
    if (look === null || !clips.length) return;
    stop();
    const at = clipAt(clips, look);
    from.current = at.atMs;
    setIndex(at.index);
    if (video.current) video.current.currentTime = at.atMs / 1000;
    // Танҳо лаҳзаи интихобшуда муҳим аст, на ҳар тағйири клип.
  }, [look]);
  useEffect(() => {
    if (!playing || !clip) return;
    const element = video.current;
    if (index > 0) veil.current?.animate([{ opacity: 1 }, { opacity: 0 }], 300);
    if (index === 0 && sound.current) {
      sound.current.currentTime = s.audioStartMs / 1000;
      sound.current.play().catch(() => {});
    }
    if (element) {
      element.currentTime = clip.startMs / 1000;
      element.playbackRate = clip.speed;
      element.play().catch(() => {});
      return;
    }
    const timer = setTimeout(next, clipLength(clip));
    return () => clearTimeout(timer);
  }, [playing, index, clip?.key]);
  useEffect(() => {
    if (video.current) video.current.volume = s.videoVolume / 100;
    if (sound.current) sound.current.volume = s.audioVolume / 100;
  }, [s.videoVolume, s.audioVolume, index, audio]);
  if (!clip) return null;
  return (
    <div
      role="group"
      aria-label={t.reels.create.preview}
      className="relative flex aspect-9/16 h-[min(38dvh,480px)] shrink-0 overflow-hidden bg-black max-md:mx-auto md:h-120"
    >
      {clip.isImage ? (
        <img src={clip.url} alt="" className="size-full object-contain" />
      ) : (
        <video
          key={clip.key}
          ref={video}
          src={clip.url}
          playsInline
          preload="auto"
          className="size-full object-contain"
          onLoadedMetadata={(event) => {
            event.currentTarget.currentTime =
              (playing ? clip.startMs : (from.current ?? clip.startMs)) / 1000;
            event.currentTarget.playbackRate = clip.speed;
          }}
          onTimeUpdate={(event) => {
            if (playing && event.currentTarget.currentTime * 1000 >= clip.endMs)
              next();
          }}
          onEnded={() => playing && next()}
        />
      )}
      <span
        ref={veil}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0"
        style={{ background: COLORS[clip.transition] }}
      />
      {audio && <audio ref={sound} src={audio.url} loop preload="auto" />}
      {phase === "cut" && coverFile && !playing && (
        <img
          src={coverFile.url}
          alt={t.reels.create.coverAlt}
          className="absolute inset-0 size-full object-cover"
        />
      )}
      <button
        type="button"
        aria-label={playing ? t.reels.create.pause : t.reels.create.play}
        onClick={() => {
          if (playing) return stop();
          stopAudio();
          setIndex(0);
          setPlaying(true);
        }}
        className="absolute right-3 bottom-3 flex size-11 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/75"
      >
        {playing ? (
          <Pause className="size-5 fill-white" aria-hidden="true" />
        ) : (
          <Play className="size-5 fill-white" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
