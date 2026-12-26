"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/shared/i18n/LocaleProvider";
import { stopAudio } from "../audioPlayer";
import { ClipsPreview } from "./ClipsPreview";
import { useReelCreate } from "./reelStore";

export function ReelPreview() {
  const many = useReelCreate((state) => state.clips.length > 0);
  return many ? <ClipsPreview /> : <VideoPreview />;
}

// Натиҷа пеш аз нашр: қисми буридашуда, ду садо бо баландии худ, Remix паҳлу ба паҳлу (010-AC20, AC21, AC29).
function VideoPreview() {
  const t = useT();
  const s = useReelCreate();
  const { source, trim, look, audio, remixOf, coverFile, phase } = s;
  const video = useRef<HTMLVideoElement>(null);
  const original = useRef<HTMLVideoElement>(null);
  const sound = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [broken, setBroken] = useState(false);
  const start = trim.startMs / 1000;
  const end = trim.endMs / 1000;

  const stop = () => {
    video.current?.pause();
    original.current?.pause();
    sound.current?.pause();
    setPlaying(false);
  };
  const begin = () => {
    if (!video.current) return;
    stopAudio();
    video.current.currentTime = start;
    if (original.current) original.current.currentTime = 0;
    if (sound.current) sound.current.currentTime = s.audioStartMs / 1000;
    for (const element of [video, original, sound])
      element.current?.play().catch(() => {});
    setPlaying(true);
  };
  // Ҳангоми кашидани даста кадри ҳамон лаҳза меояд.
  useEffect(() => {
    if (look === null || !video.current) return;
    stop();
    video.current.currentTime = look / 1000;
  }, [look]);
  useEffect(() => {
    if (video.current) video.current.volume = s.videoVolume / 100;
    if (original.current) original.current.volume = s.videoVolume / 100;
    if (sound.current) sound.current.volume = s.audioVolume / 100;
  }, [s.videoVolume, s.audioVolume, audio, remixOf, source]);
  // Садо ё лаҳзааш иваз шуд: аз нав шунидан лозим аст.
  useEffect(stop, [audio, s.audioStartMs]);
  if (!source) return null;
  const half = remixOf ? "w-1/2" : "w-full";
  const showCover = phase === "cut" && coverFile && !playing;
  return (
    <div
      role="group"
      aria-label={t.reels.create.preview}
      className="relative flex aspect-9/16 h-[min(38dvh,480px)] shrink-0 overflow-hidden bg-black max-md:mx-auto md:h-120"
    >
      {remixOf && (
        <video
          ref={original}
          src={remixOf.media[0].url}
          poster={remixOf.media[0].poster}
          aria-label={t.reels.create.original}
          playsInline
          loop
          preload="metadata"
          className="h-full w-1/2 object-cover"
        />
      )}
      {broken ? (
        <p
          className={`flex h-full items-center p-4 text-center text-sm text-white ${half}`}
        >
          {t.reels.create.noPreview}
        </p>
      ) : (
        <video
          ref={video}
          src={source.url}
          playsInline
          preload="auto"
          className={`h-full ${half} ${remixOf ? "object-cover" : "object-contain"}`}
          onLoadedMetadata={(event) => {
            event.currentTarget.currentTime = (look ?? trim.startMs) / 1000;
          }}
          onTimeUpdate={(event) => {
            // Мисли натиҷа: аз охири қисми буридашуда боз аз аввал.
            if (playing && end && event.currentTarget.currentTime >= end)
              begin();
          }}
          onEnded={() => playing && begin()}
          onError={() => setBroken(true)}
        />
      )}
      {audio && <audio ref={sound} src={audio.url} loop preload="auto" />}
      {showCover && (
        <img
          src={coverFile.url}
          alt={t.reels.create.coverAlt}
          className="absolute inset-0 size-full object-cover"
        />
      )}
      {!broken && (
        <button
          type="button"
          aria-label={playing ? t.reels.create.pause : t.reels.create.play}
          onClick={() => (playing ? stop() : begin())}
          className="absolute right-3 bottom-3 flex size-11 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/75"
        >
          {playing ? (
            <Pause className="size-5 fill-white" aria-hidden="true" />
          ) : (
            <Play className="size-5 fill-white" aria-hidden="true" />
          )}
        </button>
      )}
    </div>
  );
}
