"use client";

import { useQueryClient } from "@tanstack/react-query";
import { CircleCheck, LoaderCircle } from "lucide-react";
import { useEffect } from "react";
import { refreshOwnPosts, useRetryPost } from "@/features/posts/api";
import { ScheduledDone } from "@/features/posts/options/Scheduled";
import { errorText } from "@/shared/i18n/errorText";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { SafeLink } from "@/shared/ui/SafeLink";
import { showToast } from "@/shared/ui/toast";
import { useReel } from "../api";
import { openReel, resetReel, useReelCreate } from "./reelStore";
import { useSaveReel } from "./useSaveReel";

export function SaveStep() {
  const { phase, reelId } = useReelCreate();
  return (
    <div className="flex min-h-80 flex-col items-center justify-center gap-4 overflow-y-auto p-6 text-center md:min-h-[366px]">
      {phase === "processing" && reelId ? (
        <Processing id={reelId} />
      ) : (
        <Sending />
      )}
    </div>
  );
}

function Sending() {
  const t = useT();
  const words = t.reels.create;
  const { phase, progress, error, mode } = useReelCreate();
  const save = useSaveReel();
  const percent = Math.floor(progress * 100);
  if (phase === "interrupted")
    return (
      <>
        <p role="alert">{error ? errorText(t, error) : words.interrupted}</p>
        <p className="text-sm text-muted">{words.interrupted}</p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button
            size="profile"
            variant="secondary"
            onClick={() => useReelCreate.setState({ phase: "details" })}
          >
            {t.common.back}
          </Button>
          <Button size="profile" onClick={() => save(mode)}>
            {t.common.retry}
          </Button>
        </div>
      </>
    );
  return (
    <>
      <p role="status">{phase === "saving" ? words.saving : words.uploading}</p>
      <div
        role="progressbar"
        aria-label={words.uploading}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="h-2 w-full overflow-hidden rounded-full bg-surface"
      >
        <div className="h-full bg-primary" style={{ width: `${percent}%` }} />
      </div>
      <p className="text-sm text-muted">{percent}%</p>
    </>
  );
}

function Processing({ id }: { id: string }) {
  const t = useT();
  const words = t.reels.create;
  const client = useQueryClient();
  const { data: reel } = useReel(id);
  const retry = useRetryPost(id);
  const state = reel?.state;
  useEffect(() => {
    if (state === "PUBLISHED") refreshOwnPosts(client);
  }, [state, client]);
  if (state === "PUBLISHED")
    return (
      <>
        <CircleCheck
          className="size-24 text-primary"
          strokeWidth={1}
          aria-hidden="true"
        />
        <p role="status" className="text-xl font-bold">
          {words.published}
        </p>
        <Button asChild size="profile">
          <SafeLink href={`/reels/${id}`} onClick={resetReel}>
            {words.open}
          </SafeLink>
        </Button>
      </>
    );
  if (state === "SCHEDULED")
    return <ScheduledDone post={reel!} onOpen={resetReel} />;
  if (state === "FAILED")
    return (
      <>
        <p role="alert">{t.reels.failed}</p>
        {reel?.reel.audioLost && (
          <p className="text-sm text-muted">{words.audioLost}</p>
        )}
        <div className="flex flex-wrap justify-center gap-2">
          <Button
            size="profile"
            variant="secondary"
            onClick={() => openReel(id)}
          >
            {t.reels.change}
          </Button>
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
        </div>
      </>
    );
  return (
    <>
      <LoaderCircle className="size-10 animate-spin" aria-hidden="true" />
      <p role="status">{words.processing}</p>
    </>
  );
}
