"use client";

import { CircleAlert, LoaderCircle } from "lucide-react";
import { useRetryPost } from "@/features/posts/api";
import { errorText } from "@/shared/i18n/errorText";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { showToast } from "@/shared/ui/toast";
import type { Reel } from "./api";
import { openReel } from "./create/reelStore";

// Reel-и худам пеш аз нашр: коркард ё хато (010-AC25, AC26).
export function ReelStatus({ reel }: { reel: Reel }) {
  const t = useT();
  const retry = useRetryPost(reel.id);
  const failed = reel.state === "FAILED";
  return (
    <div className="flex size-full flex-col items-center justify-center gap-4 bg-[#111] p-8 text-center text-white">
      {failed ? (
        <CircleAlert className="size-10" aria-hidden="true" />
      ) : (
        <LoaderCircle className="size-10 animate-spin" aria-hidden="true" />
      )}
      <p role="status">{failed ? t.reels.failed : t.reels.processing}</p>
      {failed ? (
        <>
          {reel.reel.audioLost && (
            <p className="text-sm">{t.reels.create.audioLost}</p>
          )}
          <Button
            size="profile"
            pending={retry.isPending}
            onClick={() =>
              retry.mutate(undefined, {
                onError: (error) => showToast(errorText(t, error), "error"),
              })
            }
          >
            {t.common.retry}
          </Button>
          <Button
            size="profile"
            variant="secondary"
            onClick={() => openReel(reel.id)}
          >
            {t.reels.change}
          </Button>
        </>
      ) : (
        <p className="text-sm text-white/70">{t.reels.processingHint}</p>
      )}
    </div>
  );
}
