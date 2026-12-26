"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { UserRound, X } from "lucide-react";
import { useState } from "react";
import { useMe } from "@/features/auth/session";
import { useFail } from "@/features/interactions/api";
import { useTagAction } from "@/features/profile/TaggedGrid";
import { api, type ApiError } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { SafeLink } from "@/shared/ui/SafeLink";
import { showToast } from "@/shared/ui/toast";
import type { Post } from "./api";

// Қайдҳои як файл: пӯшидаанд, бо тугма кушода мешаванд (017-AC6). Видео: қайдҳо бе нуқта.
export function PostTags({ post, mediaId }: { post: Post; mediaId: string }) {
  const t = useT();
  const words = t.extras;
  const { id: me } = useMe();
  const fail = useFail();
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const file = post.media.find((one) => one.id === mediaId);
  const video = file?.mimeType.startsWith("video/");
  const people = (post.people ?? []).filter((one) =>
    one.mediaId
      ? one.mediaId === mediaId
      : video || post.media[0].id === mediaId,
  );
  const untag = useMutation<unknown, ApiError>({
    mutationFn: () => api(`/posts/${post.id}/people/me`, { method: "DELETE" }),
    onSuccess: () => {
      showToast(words.untagged);
      return client.invalidateQueries();
    },
    onError: fail,
  });
  const tag = useTagAction();
  if (!people.length) return null;
  const placed = people.filter((one) => one.mediaId);
  const listed = people.filter((one) => !one.mediaId);
  const chip = (one: (typeof people)[number]) => (
    <span className="flex items-center rounded-md bg-black/80 text-xs font-semibold text-white">
      <SafeLink href={`/${one.username}`} className="px-2 py-1.5">
        {one.username}
      </SafeLink>
      {one.accountId === me && (
        <button
          type="button"
          className="min-h-7 px-1.5 underline"
          onClick={() =>
            tag.mutate({ id: post.id, change: { onGrid: !one.onGrid } })
          }
        >
          {one.onGrid ? t.profileExtras.offGrid : t.profileExtras.toGrid}
        </button>
      )}
      {one.accountId === me && (
        <button
          type="button"
          aria-label={words.untagMe}
          className="flex size-7 items-center justify-center"
          onClick={() => untag.mutate()}
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
      )}
    </span>
  );
  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-label={words.showTagged}
        aria-expanded={open}
        className="absolute bottom-2 left-2 z-10 size-8 rounded-full bg-black/70 text-white hover:bg-black/80"
        onClick={() => setOpen(!open)}
      >
        <UserRound className="size-4 fill-current" aria-hidden="true" />
      </Button>
      {open &&
        placed.map((one) => (
          <span
            key={one.accountId}
            className="absolute z-10 -translate-x-1/2 -translate-y-1/2"
            style={{
              left: `${(one.x ?? 0.5) * 100}%`,
              top: `${(one.y ?? 0.5) * 100}%`,
            }}
          >
            {chip(one)}
          </span>
        ))}
      {open && listed.length > 0 && (
        <ul
          aria-label={words.tagged}
          className="absolute bottom-12 left-2 z-10 flex flex-col items-start gap-1"
        >
          {listed.map((one) => (
            <li key={one.accountId}>{chip(one)}</li>
          ))}
        </ul>
      )}
    </>
  );
}
