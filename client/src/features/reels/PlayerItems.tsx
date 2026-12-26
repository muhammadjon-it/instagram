"use client";

import { useEffect, useState } from "react";
import { usePlayer } from "@/features/posts/playerStore";
import { useT } from "@/shared/i18n/LocaleProvider";
import { MenuItem } from "@/shared/ui/action-menu";
import { showToast } from "@/shared/ui/toast";
import type { Reel } from "./api";
import { canMini, openMini } from "./MiniReel";

// Дар компютер видео тоза аст, пас субтитр, суръат ва равзанаи хурд дар менюи «•••» меистанд.
// Дар телефон онҳо дар болои видеоянд (ReelsPlayer.tsx).
export function PlayerItems({ reel }: { reel: Reel }) {
  const t = useT();
  const words = t.reelExtras;
  const rate = usePlayer((state) => state.rate);
  const captions = usePlayer((state) => state.captions);
  const [mini, setMini] = useState(false);
  useEffect(() => setMini(canMini()), []);
  const time = () =>
    document.querySelector<HTMLVideoElement>(`[data-video="${reel.id}"]`)
      ?.currentTime ?? 0;
  return (
    <>
      {reel.reel.hasSubtitles && (
        <MenuItem
          className="max-md:hidden"
          onSelect={() => usePlayer.setState({ captions: !captions })}
        >
          {captions ? words.subtitles.off : words.subtitles.on}
        </MenuItem>
      )}
      <MenuItem
        className="max-md:hidden"
        onSelect={() => usePlayer.setState({ rate: rate === 1 ? 2 : 1 })}
      >
        {words.playSpeed(rate)}
      </MenuItem>
      {mini && ["PUBLISHED", "ARCHIVED"].includes(reel.state) && (
        <MenuItem
          className="max-md:hidden"
          onSelect={() =>
            openMini(reel, time()).catch(() => showToast(words.miniFailed))
          }
        >
          {words.mini}
        </MenuItem>
      )}
    </>
  );
}
