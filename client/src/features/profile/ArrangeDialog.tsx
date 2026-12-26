"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { GripVertical } from "lucide-react";
import { useRef, useState } from "react";
import { useFail } from "@/features/interactions/api";
import { PROFILE_GRID } from "@/features/interactions/ProfileGrid";
import { Thumb } from "@/features/posts/Thumb";
import { api, type ApiError } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { showToast } from "@/shared/ui/toast";
import { LoadMore } from "./LoadMore";
import { useContent, type Profile } from "./useProfile";

const COLUMNS = 3;

// Соҳиб постҳоро мекашад ё бо тирчаҳо мегузаронад (019-AC4). Маҳкамшудаҳо ҳамеша аввал мемонанд.
export function ArrangeDialog({
  profile,
  onClose,
}: {
  profile: Profile;
  onClose: () => void;
}) {
  const t = useT();
  const words = t.profileExtras;
  const client = useQueryClient();
  const content = useContent(profile.id, "posts");
  const [order, setOrder] = useState<string[] | null>(null);
  const dragged = useRef<string | null>(null);
  const items =
    content.data?.pages
      .flatMap((page) => page.items)
      .filter((item) => !item.pinned) ?? [];
  const byId = new Map(items.map((item) => [item.id, item]));
  // Саҳифаи нав бор шуд: постҳои он ба охири тартиби интихобшуда меоянд.
  const ids = order
    ? [
        ...order,
        ...items.map(({ id }) => id).filter((id) => !order.includes(id)),
      ]
    : items.map(({ id }) => id);
  const move = (id: string, to: number) => {
    const from = ids.indexOf(id);
    if (to < 0 || to >= ids.length || to === from) return;
    setOrder(ids.toSpliced(from, 1).toSpliced(to, 0, id));
  };
  const save = useMutation<unknown, ApiError, string[] | null>({
    mutationFn: (next) =>
      api(`/profiles/${profile.id}/grid`, {
        method: next ? "PUT" : "DELETE",
        ...(next && { body: { ids: next } }),
      }),
    onSuccess: async () => {
      showToast(words.arranged);
      onClose();
      await client.invalidateQueries({
        queryKey: ["profile-content", profile.id],
      });
      await client.invalidateQueries({ queryKey: ["profile"] });
    },
    onError: useFail(),
  });
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={words.arrange} className="md:w-[560px]">
        <div className="flex flex-col gap-3 p-4">
          <p id="arrange-hint" className="text-sm text-muted">
            {words.arrangeHint}
          </p>
          <ul className={PROFILE_GRID}>
            {ids.map((id, index) => {
              const cover = byId.get(id)?.media[0];
              return (
                <li key={id} data-arrange={id} className="relative">
                  <span className="block aspect-3/4 overflow-hidden bg-surface">
                    {cover && <Thumb media={cover} className="size-full" />}
                  </span>
                  <button
                    type="button"
                    aria-label={words.move(index + 1)}
                    aria-describedby="arrange-hint"
                    className="absolute inset-0 flex cursor-grab touch-none items-start justify-end p-1.5 active:cursor-grabbing"
                    onPointerDown={(event) => {
                      event.currentTarget.setPointerCapture(event.pointerId);
                      dragged.current = id;
                    }}
                    onPointerMove={(event) => {
                      if (dragged.current !== id) return;
                      const under = document
                        .elementsFromPoint(event.clientX, event.clientY)
                        .map((one) => one.closest("[data-arrange]"))
                        .find(Boolean)
                        ?.getAttribute("data-arrange");
                      if (under && under !== id) move(id, ids.indexOf(under));
                    }}
                    onPointerUp={() => (dragged.current = null)}
                    onPointerCancel={() => (dragged.current = null)}
                    onKeyDown={(event) => {
                      const step = {
                        ArrowLeft: -1,
                        ArrowRight: 1,
                        ArrowUp: -COLUMNS,
                        ArrowDown: COLUMNS,
                      }[event.key];
                      if (!step) return;
                      event.preventDefault();
                      move(id, index + step);
                    }}
                  >
                    <GripVertical
                      className="size-6 rounded bg-black/60 p-0.5 text-white"
                      aria-hidden="true"
                    />
                  </button>
                </li>
              );
            })}
          </ul>
          <LoadMore query={content} />
          <div className="sticky bottom-0 flex gap-2 bg-popover py-2">
            <Button
              size="profile"
              className="flex-1"
              disabled={!order}
              pending={save.isPending}
              onClick={() => save.mutate(ids)}
            >
              {t.profile.save}
            </Button>
            <Button
              size="profile"
              variant="secondary"
              className="flex-1"
              disabled={save.isPending || !profile.arranged}
              onClick={() => save.mutate(null)}
            >
              {words.byDate}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
