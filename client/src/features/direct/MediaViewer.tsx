"use client";

import type { Media } from "@/features/posts/api";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Dialog, DialogFrame, DialogTitle } from "@/shared/ui/dialog";

// Акс ё видео дар андозаи пурра.
export function MediaViewer({
  media,
  onClose,
}: {
  media: Media;
  onClose: () => void;
}) {
  const t = useT();
  const isVideo = media.mimeType.startsWith("video/");
  const style = "max-h-[90dvh] max-w-full md:max-w-[90vw]";
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogFrame className="flex justify-center bg-black md:w-fit md:rounded-lg">
        <DialogTitle className="sr-only">
          {isVideo ? t.direct.content.VIDEO : t.direct.content.IMAGE}
        </DialogTitle>
        {isVideo ? (
          <video
            src={media.url}
            controls
            autoPlay
            playsInline
            className={style}
          />
        ) : (
          <img src={media.url} alt={t.direct.content.IMAGE} className={style} />
        )}
      </DialogFrame>
    </Dialog>
  );
}
