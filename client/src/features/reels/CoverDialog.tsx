"use client";

import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useFail } from "@/features/interactions/api";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { useReelSettings, type Reel } from "./api";
import { CoverPicker } from "./create/CoverPicker";
import { readCover } from "./create/reelFiles";
import { sendCover } from "./create/saveReel";
import { useFrames } from "./create/useFrames";

// Муқоваи Reel-и нашршуда: видео аз нав коркард намешавад (010-AC27).
export function CoverDialog({
  reel,
  onClose,
}: {
  reel: Reel;
  onClose: () => void;
}) {
  const t = useT();
  const [media] = reel.media;
  const length = media.durationMs ?? 0;
  const frames = useFrames(media.url, length);
  const video = useRef<HTMLVideoElement>(null);
  const [atMs, setAtMs] = useState(0);
  const [file, setFile] = useState<{ file: File; url: string } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const settings = useReelSettings(reel.id);
  const onError = useFail();
  const save = useMutation({
    mutationFn: async () => {
      const cover = file ? { mediaId: await sendCover(file.file) } : { atMs };
      // Хатои онро худи useReelSettings нишон медиҳад.
      return settings.mutateAsync({ cover }).then(onClose, () => {});
    },
    onError,
  });
  useEffect(() => () => void (file && URL.revokeObjectURL(file.url)), [file]);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={t.reels.changeCover} className="md:w-[400px]">
        <div className="flex flex-col gap-4 p-5">
          <div className="mx-auto aspect-9/16 h-72 overflow-hidden rounded-lg bg-black">
            {file ? (
              <img
                src={file.url}
                alt={t.reels.create.coverAlt}
                className="size-full object-cover"
              />
            ) : (
              <video
                ref={video}
                src={media.url}
                muted
                playsInline
                preload="auto"
                aria-label={t.reels.create.coverAlt}
                className="size-full object-cover"
              />
            )}
          </div>
          <CoverPicker
            frames={frames}
            length={length}
            atMs={atMs}
            hasFile={file !== null}
            onAt={(value) => {
              setFile(null);
              setAtMs(value);
              if (video.current) video.current.currentTime = value / 1000;
            }}
            onFile={async (chosen) => {
              if (!chosen) return;
              setProblem(null);
              const result = await readCover(chosen);
              if ("code" in result)
                return setProblem(
                  t.reels.create[result.code](result.name, result.limit),
                );
              setFile({ file: result.file, url: result.url });
            }}
          />
          {problem && (
            <p role="alert" className="text-sm break-words text-danger-ink">
              {problem}
            </p>
          )}
          <Button
            size="profile"
            pending={save.isPending}
            onClick={() => save.mutate()}
          >
            {t.posts.save}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
