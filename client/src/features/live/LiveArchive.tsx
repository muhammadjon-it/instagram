"use client";

import { Clapperboard, Download, Play, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useMe } from "@/features/auth/session";
import { clock } from "@/features/calls/clock";
import { ConfirmDialog } from "@/features/profile/ConfirmDialog";
import { LoadError } from "@/features/profile/LoadError";
import { LoadMore } from "@/features/profile/LoadMore";
import { openReel } from "@/features/reels/create/reelStore";
import { formatDate, formatDateTime } from "@/shared/i18n/dates";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { Skeleton } from "@/shared/ui/skeleton";
import {
  useDeleteRecording,
  useMakeReel,
  useRecordings,
  type Recording,
} from "./api";

const MAX_REEL = 3 * 60_000;
const file = (id: string, download = false) =>
  `/api/live/recordings/${id}/file${download ? "?download=1" : ""}`;

// Сабтҳои эфир: танҳо барои соҳиб, 30 рӯз (015-AC25, 015-AC26).
export function LiveArchive() {
  const t = useT();
  const { locale } = useLocale();
  const { timeZone } = useMe();
  const query = useRecordings();
  const remove = useDeleteRecording();
  const [watched, setWatched] = useState<Recording | null>(null);
  const [cut, setCut] = useState<Recording | null>(null);
  const [removed, setRemoved] = useState<Recording | null>(null);
  const words = t.live.archive;
  const { data, error, isFetching, refetch } = query;
  if (!data)
    return error ? (
      <LoadError error={error} pending={isFetching} onRetry={() => refetch()} />
    ) : (
      <Skeleton className="m-4 h-20" />
    );
  const rows = data.pages.flatMap((page) => page.recordings);
  return (
    <>
      {rows.length ? (
        <ul className="flex flex-col gap-3 px-4 md:px-0">
          {rows.map((row) => (
            <li
              key={row.id}
              className="flex flex-wrap items-center gap-3 rounded-2xl border border-line p-4 text-sm"
            >
              <div className="min-w-0 flex-1 basis-50">
                <p className="truncate font-semibold">
                  {row.title ?? t.live.title}
                </p>
                <p className="text-muted">
                  {formatDateTime(new Date(row.startedAt), locale, timeZone)}
                  {row.durationMs !== null && ` · ${clock(row.durationMs)}`}
                </p>
                <p className="text-muted">
                  {words.until(
                    formatDate(new Date(row.expiresAt), locale, timeZone),
                  )}
                </p>
                {row.incomplete && <p>{words.incomplete}</p>}
                {row.state !== "READY" && (
                  <p role="status">
                    {row.state === "FAILED" ? words.failed : words.processing}
                  </p>
                )}
              </div>
              {row.state === "READY" && (
                <>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={words.open}
                    onClick={() => setWatched(row)}
                  >
                    <Play aria-hidden="true" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={words.reel}
                    onClick={() => setCut(row)}
                  >
                    <Clapperboard aria-hidden="true" />
                  </Button>
                  <Button asChild size="icon" variant="ghost">
                    <a
                      href={file(row.id, true)}
                      download
                      aria-label={words.download}
                    >
                      <Download aria-hidden="true" />
                    </a>
                  </Button>
                </>
              )}
              <Button
                size="icon"
                variant="ghost"
                aria-label={words.remove}
                onClick={() => setRemoved(row)}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-16 text-center text-muted">{words.empty}</p>
      )}
      <LoadMore query={query} />
      {watched && (
        <Dialog open onOpenChange={(open) => !open && setWatched(null)}>
          <DialogContent title={watched.title ?? t.live.title}>
            <video
              src={file(watched.id)}
              controls
              autoPlay
              className="mx-auto max-h-[75dvh] bg-black"
            />
          </DialogContent>
        </Dialog>
      )}
      {cut && <CutDialog row={cut} onClose={() => setCut(null)} />}
      {removed && (
        <ConfirmDialog
          title={words.removeTitle}
          text={words.removeHint}
          action={words.remove}
          danger
          pending={remove.isPending}
          onConfirm={() =>
            remove.mutate(removed.id, { onSuccess: () => setRemoved(null) })
          }
          onClose={() => setRemoved(null)}
        />
      )}
    </>
  );
}

// Қисми то 3 дақиқа барои Reel (015-AC27). Нашр баъд дар Create Reel аст.
function CutDialog({ row, onClose }: { row: Recording; onClose: () => void }) {
  const t = useT();
  const router = useRouter();
  const words = t.live.archive;
  const total = row.durationMs ?? 0;
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(Math.min(total, 60_000));
  const video = useRef<HTMLVideoElement>(null);
  const make = useMakeReel();
  const length = end - start;
  const wrong = length < 1000 || length > MAX_REEL;
  const look = (ms: number) => {
    if (video.current) video.current.currentTime = ms / 1000;
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={words.reel} className="md:w-[480px]">
        <form
          className="flex flex-col gap-4 p-4 text-sm"
          onSubmit={(event) => {
            event.preventDefault();
            make.mutate(
              { id: row.id, startMs: start, endMs: end },
              {
                onSuccess({ reelId }) {
                  onClose();
                  router.push("/");
                  void openReel(reelId);
                },
              },
            );
          }}
        >
          <video
            ref={video}
            src={file(row.id)}
            controls
            muted
            className="mx-auto max-h-[45dvh] bg-black"
          />
          <p>{words.reelHint}</p>
          {(
            [
              [words.from, start, setStart],
              [words.to, end, setEnd],
            ] as const
          ).map(([label, value, change]) => (
            <label key={label} className="flex items-center gap-3">
              <span className="w-16 shrink-0">
                {label} {clock(value)}
              </span>
              <input
                type="range"
                min={0}
                max={total}
                step={500}
                value={value}
                className="h-11 min-w-0 flex-1 accent-primary"
                onChange={(event) => {
                  const next = Math.min(Number(event.target.value), total);
                  change(next);
                  look(next);
                }}
              />
            </label>
          ))}
          <p role="status" className={wrong ? "text-danger-ink" : "text-muted"}>
            {wrong
              ? words.tooLong
              : make.isPending
                ? words.making
                : words.length(clock(length))}
          </p>
          <Button
            type="submit"
            size="profile"
            disabled={wrong}
            pending={make.isPending}
          >
            {words.make}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
