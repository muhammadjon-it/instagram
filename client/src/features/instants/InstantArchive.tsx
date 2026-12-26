"use client";

import { Camera } from "lucide-react";
import { useState } from "react";
import { useMe } from "@/features/auth/session";
import { Thumb } from "@/features/posts/Thumb";
import { ConfirmDialog } from "@/features/profile/ConfirmDialog";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { Empty, GridSkeleton } from "@/features/profile/ProfileTabs";
import { chooseFile, openComposer } from "@/features/stories/composerStore";
import { toError } from "@/shared/api/client";
import { formatDateTime } from "@/shared/i18n/dates";
import { errorText } from "@/shared/i18n/errorText";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { showToast } from "@/shared/ui/toast";
import {
  useDeleteInstant,
  useInstantArchive,
  useUndoInstant,
  type OwnInstant,
} from "./api";

// Instant-ҳои худам, 1 сол, танҳо барои ман (013-AC21).
export function InstantArchive() {
  const t = useT();
  const { locale } = useLocale();
  const { timeZone } = useMe();
  const query = useInstantArchive();
  const [open, setOpen] = useState<OwnInstant | null>(null);
  const rows = query.data?.pages.flatMap((page) => page.instants);
  const dateOf = (item: OwnInstant) =>
    formatDateTime(new Date(item.createdAt), locale, timeZone);
  return (
    <>
      <p className="px-4 py-4 text-center text-xs text-muted">
        {t.instants.archiveHint}
      </p>
      {!rows ? (
        query.error ? (
          <LoadError
            error={query.error}
            pending={query.isFetching}
            onRetry={() => query.refetch()}
          />
        ) : (
          <GridSkeleton />
        )
      ) : rows.length ? (
        <ul className="grid grid-cols-3 gap-1 md:gap-3">
          {rows.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                aria-label={`Instant, ${dateOf(item)}`}
                onClick={() => setOpen(item)}
                className="relative block aspect-3/4 w-full overflow-hidden rounded-lg bg-secondary -outline-offset-2"
              >
                <Thumb media={item.media} className="size-full" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <Empty icon={Camera} title={t.instants.archiveEmpty} />
      )}
      <LoadMore query={query} />
      {open && (
        <Details
          item={open}
          date={dateOf(open)}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}

function Details({
  item,
  date,
  onClose,
}: {
  item: OwnInstant;
  date: string;
  onClose: () => void;
}) {
  const t = useT();
  const undo = useUndoInstant();
  const remove = useDeleteInstant();
  const [asking, setAsking] = useState(false);
  const [moving, setMoving] = useState(false);
  const [opened] = useState(() => Date.now());
  const waiting =
    item.openedBy < item.sentTo && new Date(item.expiresAt).getTime() > opened;

  // Ҳамон акс ба Create Story меравад: матн, элементҳо ва аудитория он ҷо интихоб мешаванд.
  async function toStory() {
    setMoving(true);
    try {
      const response = await fetch(item.media.url);
      if (!response.ok) throw toError(response.status);
      const blob = await response.blob();
      onClose();
      openComposer();
      await chooseFile(new File([blob], "instant.jpg", { type: blob.type }));
    } catch (error) {
      setMoving(false);
      showToast(
        errorText(
          t,
          "status" in (error as object) ? (error as never) : toError(0),
        ),
        "error",
      );
    }
  }
  return (
    <>
      <Dialog open onOpenChange={(open) => !open && onClose()}>
        <DialogContent title={date} className="md:w-[420px]">
          <div className="flex flex-col gap-3 p-4 text-sm">
            <img
              src={item.media.url}
              alt={item.caption ?? date}
              className="max-h-[52dvh] w-full rounded-2xl bg-black object-contain"
            />
            {item.caption && (
              <p className="text-center break-words">{item.caption}</p>
            )}
            <p className="text-center text-xs text-muted">
              {item.audience === "FRIENDS"
                ? t.instants.friends
                : item.audience === "LIST"
                  ? t.lists.title
                  : t.instants.close}
              {" · "}
              {t.instants.seen(item.openedBy, item.sentTo)}
            </p>
            <Button size="profile" pending={moving} onClick={toStory}>
              {t.instants.toStory}
            </Button>
            {waiting && (
              <Button
                size="profile"
                variant="secondary"
                pending={undo.isPending}
                onClick={() =>
                  undo.mutate(item.id, {
                    onSuccess({ undone }) {
                      showToast(t.instants.undone(undone));
                      onClose();
                    },
                  })
                }
              >
                {t.instants.undo}
              </Button>
            )}
            <Button
              size="profile"
              variant="secondary"
              className="text-danger-ink"
              onClick={() => setAsking(true)}
            >
              {t.instants.delete}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      {asking && (
        <ConfirmDialog
          title={t.instants.deleteTitle}
          text={t.instants.deleteHint}
          action={t.instants.delete}
          danger
          pending={remove.isPending}
          onClose={() => setAsking(false)}
          onConfirm={() =>
            remove.mutate(item.id, {
              onSuccess() {
                showToast(t.instants.deleted);
                onClose();
              },
            })
          }
        />
      )}
    </>
  );
}
