"use client";

import { useT } from "@/shared/i18n/LocaleProvider";
import { MenuItem } from "@/shared/ui/action-menu";
import { downloadReel, useReelSettings, type Reel } from "./api";

// Бандҳои менюи Reel-и худам: Share to Feed, Remix ва Download (010-AC23, AC27, AC28).
export function OwnReelItems({
  reel,
  onSubtitles,
}: {
  reel: Reel;
  onSubtitles: () => void;
}) {
  const t = useT();
  const { mutate } = useReelSettings(reel.id);
  const { inFeed, allowDownload, allowRemix, allowTemplate, canDownload } =
    reel.reel;
  return (
    <>
      <MenuItem onSelect={() => mutate({ inFeed: !inFeed })}>
        {inFeed ? t.reels.feedOff : t.reels.feedOn}
      </MenuItem>
      <MenuItem onSelect={() => mutate({ allowRemix: !allowRemix })}>
        {allowRemix ? t.reels.remixOff : t.reels.remixOn}
      </MenuItem>
      <MenuItem onSelect={() => mutate({ allowTemplate: !allowTemplate })}>
        {allowTemplate ? t.reelExtras.template.off : t.reelExtras.template.on}
      </MenuItem>
      <MenuItem onSelect={onSubtitles}>{t.reelExtras.subtitles.title}</MenuItem>
      <MenuItem onSelect={() => mutate({ allowDownload: !allowDownload })}>
        {allowDownload ? t.reels.downloadOff : t.reels.downloadOn}
      </MenuItem>
      {canDownload && (
        <MenuItem onSelect={() => downloadReel(reel.id)}>
          {t.reels.download}
        </MenuItem>
      )}
    </>
  );
}
