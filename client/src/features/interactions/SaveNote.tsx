"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { useMe } from "@/features/auth/session";
import { countCharacters } from "@/features/posts/captionText";
import { api, type ApiError } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { fromZonedInput, toZonedInput, zoneName } from "@/shared/i18n/zoned";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { Input } from "@/shared/ui/input";
import { showToast } from "@/shared/ui/toast";
import { useFail, type SavedItem } from "./api";

const MAX_NOTE = 200;

// Қайди шахсӣ ва ёдраскунии захира (R-190). Каси дигар онро намебинад.
export function SaveNote({
  item,
  onClose,
}: {
  item: SavedItem;
  onClose: () => void;
}) {
  const t = useT();
  const words = t.profileExtras;
  const { timeZone } = useMe();
  const client = useQueryClient();
  const id = useId();
  const [note, setNote] = useState(item.note ?? "");
  const [time, setTime] = useState(
    item.remindAt ? toZonedInput(new Date(item.remindAt), timeZone) : "",
  );
  const at = time ? fromZonedInput(time, timeZone) : null;
  const unchanged =
    item.remindAt !== null && at?.getTime() === Date.parse(item.remindAt);
  const [late, setLate] = useState(false);
  const tooLong = countCharacters(note.trim()) > MAX_NOTE;
  const save = useMutation<unknown, ApiError>({
    mutationFn: () =>
      api(`/saves/${item.postId}`, {
        method: "PATCH",
        body: {
          note: note.trim() || null,
          ...(!unchanged && { remindAt: at?.toISOString() ?? null }),
        },
      }),
    onSuccess: async () => {
      showToast(words.noteSaved);
      onClose();
      await client.invalidateQueries({ queryKey: ["saves"] });
    },
    onError: useFail(),
  });
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={words.note} className="md:w-[420px]">
        <form
          className="flex flex-col gap-3 p-4 text-sm"
          onSubmit={(event) => {
            event.preventDefault();
            const past = Boolean(at) && !unchanged && at! <= new Date();
            setLate(past);
            if (!past && !tooLong) save.mutate();
          }}
        >
          <label htmlFor={id}>{words.noteText}</label>
          <textarea
            id={id}
            rows={3}
            value={note}
            aria-invalid={tooLong}
            aria-describedby={`${id}-hint`}
            className="rounded-field border border-line bg-bg px-4 py-2 text-base"
            onChange={(event) => setNote(event.target.value)}
          />
          <p
            id={`${id}-hint`}
            role={tooLong ? "alert" : undefined}
            className={tooLong ? "text-danger-ink" : "text-muted"}
          >
            {words.noteHint}
          </p>
          <label htmlFor={`${id}-time`}>{words.remindAt}</label>
          <Input
            id={`${id}-time`}
            type="datetime-local"
            value={time}
            aria-invalid={late}
            aria-describedby={`${id}-zone`}
            onChange={(event) => {
              setTime(event.target.value);
              setLate(false);
            }}
          />
          <p
            id={`${id}-zone`}
            role={late ? "alert" : undefined}
            className={late ? "text-danger-ink" : "text-muted"}
          >
            {late ? words.pastTime : t.options.zone(zoneName(timeZone))}
          </p>
          {time && (
            <Button variant="ghost" onClick={() => setTime("")}>
              {words.noReminder}
            </Button>
          )}
          <Button type="submit" size="profile" pending={save.isPending}>
            {t.profile.save}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
