"use client";

import { ChevronRight, Clock } from "lucide-react";
import { useState } from "react";
import { useMe } from "@/features/auth/session";
import { LoadError } from "@/features/profile/LoadError";
import { api } from "@/shared/api/client";
import { formatDateTime } from "@/shared/i18n/dates";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { fromZonedInput, toZonedInput, zoneName } from "@/shared/i18n/zoned";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { showToast } from "@/shared/ui/toast";
import { useScheduled, useScheduledAction, type Scheduled } from "./api";

const MINUTE = 60_000;
const DAYS = 29 * 24 * 60 * MINUTE;
const MAX = 1000;

// Матн ва вақти нав ё тағйирёфта. Вақт бо минтақаи Settings навишта мешавад (013-AC9).
export function ScheduleDialog({
  chatId,
  body: first,
  item,
  onDone,
  onClose,
}: {
  chatId: string;
  body: string;
  item?: Scheduled;
  onDone?: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const { timeZone } = useMe();
  // Соат ҳангоми кушодан гирифта мешавад, то ҳудудҳо дар байни навиштан наҷунбанд.
  const [opened] = useState(() => Date.now());
  const [body, setBody] = useState(first);
  const [at, setAt] = useState(() =>
    toZonedInput(
      item && new Date(item.sendAt).getTime() > opened
        ? new Date(item.sendAt)
        : new Date(opened + 60 * MINUTE),
      timeZone,
    ),
  );
  const [problem, setProblem] = useState<
    "tooSoon" | "tooLate" | "badTime" | null
  >(null);
  const save = useScheduledAction((sendAt: string) =>
    item
      ? api(`/scheduled/${item.id}`, {
          method: "PATCH",
          body: { body, sendAt },
        })
      : api(`/conversations/${chatId}/scheduled`, {
          method: "POST",
          headers: { "idempotency-key": crypto.randomUUID() },
          body: { body, sendAt },
        }),
  );
  function submit() {
    const time = fromZonedInput(at, timeZone);
    if (!time) return setProblem("badTime");
    const delay = time.getTime() - Date.now();
    if (delay < MINUTE) return setProblem("tooSoon");
    if (delay > DAYS) return setProblem("tooLate");
    setProblem(null);
    save.mutate(time.toISOString(), {
      onSuccess() {
        showToast(t.chatExtras.scheduled);
        onDone?.();
        onClose();
      },
    });
  }
  const field =
    "w-full rounded-xl border border-line bg-transparent px-3 text-base md:text-sm";
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        title={item ? t.chatExtras.scheduleEdit : t.chatExtras.scheduleTitle}
        className="md:w-[440px]"
      >
        <form
          className="flex flex-col gap-4 p-5 text-sm"
          onSubmit={(event) => {
            event.preventDefault();
            if (body.trim() && !save.isPending) submit();
          }}
        >
          <label className="flex flex-col gap-1.5">
            <span className="font-semibold">{t.chatExtras.scheduleText}</span>
            <textarea
              rows={3}
              value={body}
              maxLength={MAX}
              onChange={(event) => setBody(event.target.value)}
              className={`${field} resize-none py-2.5`}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-semibold">{t.chatExtras.scheduleAt}</span>
            <input
              type="datetime-local"
              value={at}
              min={toZonedInput(new Date(opened + MINUTE), timeZone)}
              max={toZonedInput(new Date(opened + DAYS), timeZone)}
              aria-invalid={problem !== null || undefined}
              aria-describedby="schedule-hint"
              onChange={(event) => setAt(event.target.value)}
              className={`${field} h-11`}
            />
          </label>
          <p id="schedule-hint" className="text-xs text-muted">
            {t.chatExtras.scheduleHint}
            <br />
            {t.chatExtras.zone(zoneName(timeZone))}
          </p>
          {problem && (
            <p role="alert" className="text-danger-ink">
              {t.chatExtras[problem]}
            </p>
          )}
          <Button
            type="submit"
            size="profile"
            disabled={!body.trim()}
            pending={save.isPending}
          >
            {item ? t.chatExtras.save : t.chatExtras.schedule}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// Сатри болои майдони матн: танҳо вақте паёми интизор ҳаст.
export function ScheduledBar({ chatId }: { chatId: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const { data } = useScheduled(chatId);
  const count = data?.scheduled.length ?? 0;
  if (!count && !open) return null;
  return (
    <>
      {count > 0 && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex min-h-11 w-full shrink-0 items-center gap-2 border-t border-line px-4 text-sm font-semibold -outline-offset-2 hover:bg-surface"
        >
          <Clock className="size-4.5" aria-hidden="true" />
          {t.chatExtras.waiting(count)}
          <ChevronRight
            className="ml-auto size-5 text-muted"
            aria-hidden="true"
          />
        </button>
      )}
      {open && <WaitingDialog chatId={chatId} onClose={() => setOpen(false)} />}
    </>
  );
}

function WaitingDialog({
  chatId,
  onClose,
}: {
  chatId: string;
  onClose: () => void;
}) {
  const t = useT();
  const query = useScheduled(chatId);
  const rows = query.data?.scheduled;
  const [editing, setEditing] = useState<Scheduled | null>(null);
  return (
    <>
      <Dialog open onOpenChange={(open) => !open && onClose()}>
        <DialogContent
          title={t.chatExtras.waitingTitle}
          className="md:w-[480px]"
        >
          {!rows ? (
            query.error && (
              <LoadError
                error={query.error}
                pending={query.isFetching}
                onRetry={() => query.refetch()}
              />
            )
          ) : rows.length ? (
            <ul className="divide-y divide-line">
              {rows.map((item) => (
                <Waiting
                  key={item.id}
                  item={item}
                  onEdit={() => setEditing(item)}
                />
              ))}
            </ul>
          ) : (
            <p role="status" className="p-8 text-center text-sm text-muted">
              {t.chatExtras.waitingEmpty}
            </p>
          )}
        </DialogContent>
      </Dialog>
      {editing && (
        <ScheduleDialog
          chatId={chatId}
          body={editing.body}
          item={editing}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}

function Waiting({ item, onEdit }: { item: Scheduled; onEdit: () => void }) {
  const t = useT();
  const { locale } = useLocale();
  const { timeZone } = useMe();
  const send = useScheduledAction(() =>
    api(`/scheduled/${item.id}/send`, { method: "POST", body: {} }),
  );
  const remove = useScheduledAction(() =>
    api(`/scheduled/${item.id}`, { method: "DELETE" }),
  );
  const busy = send.isPending || remove.isPending;
  const failed = item.state === "FAILED";
  return (
    <li className="flex flex-col gap-1 px-5 py-4 text-sm">
      <p className="break-words whitespace-pre-line">{item.body}</p>
      <time dateTime={item.sendAt} className="text-xs text-muted">
        {formatDateTime(new Date(item.sendAt), locale, timeZone)}
      </time>
      {failed && (
        <p role="alert" className="text-xs text-danger-ink">
          {t.chatExtras.failed}
        </p>
      )}
      <div className="-ml-3 flex flex-wrap">
        {!failed && (
          <Button
            variant="ghost"
            className="h-11 px-3"
            disabled={busy}
            onClick={() => send.mutate(undefined)}
          >
            {t.chatExtras.sendNow}
          </Button>
        )}
        <Button
          variant="ghost"
          className="h-11 px-3"
          disabled={busy}
          onClick={onEdit}
        >
          {t.chatExtras.edit}
        </Button>
        <Button
          variant="ghost"
          className="h-11 px-3 text-danger-ink"
          disabled={busy}
          onClick={() => remove.mutate(undefined)}
        >
          {t.chatExtras.remove}
        </Button>
      </div>
    </li>
  );
}
