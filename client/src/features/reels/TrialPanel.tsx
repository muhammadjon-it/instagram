"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { FlaskConical } from "lucide-react";
import { useState } from "react";
import { useFail } from "@/features/interactions/api";
import { patchPost } from "@/features/interactions/patchPost";
import { refreshOwnPosts } from "@/features/posts/api";
import { ConfirmDialog } from "@/features/profile/ConfirmDialog";
import { api } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { showToast } from "@/shared/ui/toast";
import type { Reel } from "./api";

// Trial Reel барои муаллиф: омор ва «Ба ҳама кушодан» (022-AC11). Ҳазф дар менюи муқаррарӣ аст.
export function TrialPanel({ reel }: { reel: Reel }) {
  const t = useT();
  const words = t.reelExtras.trial;
  const client = useQueryClient();
  const [asking, setAsking] = useState(false);
  const open = useMutation({
    mutationFn: () => api<Reel>(`/reels/${reel.id}/open`, { method: "POST" }),
    onSuccess(saved) {
      setAsking(false);
      patchPost(client, reel.id, () => saved);
      showToast(words.opened);
      return refreshOwnPosts(client);
    },
    onError: useFail(),
  });
  const { trial } = reel.reel;
  if (!trial) return null;
  return (
    <div className="flex flex-col gap-1 self-start rounded-lg bg-black/60 p-3">
      <p className="flex items-center gap-1.5 font-semibold">
        <FlaskConical className="size-4" aria-hidden="true" />
        {words.badge}
      </p>
      <p>
        {words.stats(
          trial.views,
          trial.people,
          (trial.averageMs / 1000).toFixed(1),
        )}
      </p>
      {reel.state === "PUBLISHED" && (
        <button
          type="button"
          aria-haspopup="dialog"
          className="min-h-8 self-start font-semibold underline"
          onClick={() => setAsking(true)}
        >
          {words.open}
        </button>
      )}
      {asking && (
        <ConfirmDialog
          title={words.openTitle}
          text={words.openHint}
          action={words.open}
          pending={open.isPending}
          onClose={() => setAsking(false)}
          onConfirm={() => open.mutate()}
        />
      )}
    </div>
  );
}
