"use client";

import { Music2 } from "lucide-react";
import { useEffect, useRef } from "react";
import type { Audio } from "@/features/posts/api";
import { SafeLink } from "@/shared/ui/SafeLink";

// Мусиқии Story аз сонияи интихобшуда, бо таваққуф ва садои тамошогар (017-AC12).
export function StoryMusic({
  audio,
  title,
  running,
  muted,
}: {
  audio: Audio & { startMs: number };
  title: string;
  running: boolean;
  muted: boolean;
}) {
  const ref = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (!running) return element.pause();
    // Браузер садои худсарро манъ мекунад: пахши тугмаи садо онро сар мекунад.
    element.play().catch(() => {});
  }, [running, muted]);
  return (
    <>
      <audio
        ref={ref}
        src={audio.url}
        muted={muted}
        data-story-audio
        onLoadedMetadata={(event) =>
          (event.currentTarget.currentTime = audio.startMs / 1000)
        }
      />
      <SafeLink
        href={`/audio/${audio.id}`}
        className="absolute top-16 left-3 z-20 flex min-h-8 max-w-[80%] items-center gap-1.5 rounded-full bg-black/60 px-3 text-xs font-semibold text-white"
      >
        <Music2 className="size-3.5 shrink-0" aria-hidden="true" />
        <span className="truncate">{title}</span>
      </SafeLink>
    </>
  );
}
