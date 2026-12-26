"use client";

import { cn } from "cn";
import { Pause, Play } from "lucide-react";
import { useEffect } from "react";
import type { Audio } from "@/features/posts/api";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { showToast } from "@/shared/ui/toast";
import { stopAudio, toggleAudio, useAudioPlayer } from "./audioPlayer";
import { audioTitle } from "./audioTitle";

export function AudioButton({
  audio,
  className,
}: {
  audio: Audio;
  className?: string;
}) {
  const t = useT();
  const playing = useAudioPlayer((state) => state.id === audio.id);
  const failed = useAudioPlayer((state) => state.failed);
  useEffect(() => stopAudio, []);
  useEffect(() => {
    if (!failed) return;
    showToast(t.reels.audio.failed, "error");
    useAudioPlayer.setState({ failed: false });
  }, [failed, t]);
  const name = audioTitle(t, audio);
  const Icon = playing ? Pause : Play;
  return (
    <Button
      variant="secondary"
      size="icon"
      className={cn("shrink-0", className)}
      aria-label={
        playing ? t.reels.audio.pauseNamed(name) : t.reels.audio.playNamed(name)
      }
      onClick={() => toggleAudio(audio)}
    >
      <Icon className="size-5 fill-current" aria-hidden="true" />
    </Button>
  );
}
