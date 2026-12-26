"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { cn } from "cn";
import { useRef, useState } from "react";
import { useMe } from "@/features/auth/session";
import { refreshChats } from "@/features/direct/api";
import { useFail } from "@/features/interactions/api";
import { SMALL_DIALOG } from "@/features/profile/ConfirmDialog";
import { AudioButton } from "@/features/reels/AudioButton";
import { api } from "@/shared/api/client";
import { formatAgo } from "@/shared/i18n/dates";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { showToast } from "@/shared/ui/toast";
import { useDeleteNote, type Author, type Note } from "./api";
import { COLORS, NoteContent } from "./NoteContent";
import { NoteEditor } from "./NoteEditor";

const FIELD =
  "h-11 w-full rounded-xl border border-line bg-transparent px-3 text-base md:text-sm";

const Bubble = ({ note, author }: { note: Note; author: Author }) => {
  const { locale } = useLocale();
  const { timeZone } = useMe();
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <div
        className={cn(
          "max-w-full rounded-3xl px-4 py-3 text-base",
          note.color ? COLORS[note.color] : "bg-secondary",
        )}
      >
        <NoteContent note={note} large />
      </div>
      {note.audio && <AudioButton audio={note.audio} />}
      <Avatar
        name={author.username}
        mediaId={author.avatarMediaId}
        className="size-20 text-3xl"
      />
      <time dateTime={note.createdAt} className="text-xs text-muted">
        {formatAgo(new Date(note.createdAt), locale, undefined, timeZone)}
      </time>
    </div>
  );
};

// Note-и худ: навиштан, ё дидан бо «нав» ва «нест кардан» (013-AC13).
export function OwnNoteDialog({
  note,
  onClose,
}: {
  note: Note | null;
  onClose: () => void;
}) {
  const t = useT();
  const me = useMe();
  const [writing, setWriting] = useState(!note);
  const remove = useDeleteNote();
  if (writing) return <NoteEditor onClose={onClose} />;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={t.notes.yours} className={SMALL_DIALOG}>
        <div className="flex flex-col gap-4 p-5">
          {note && <Bubble note={note} author={me} />}
          <Button size="profile" onClick={() => setWriting(true)}>
            {t.notes.new}
          </Button>
          <Button
            size="profile"
            variant="secondary"
            className="text-danger-ink"
            pending={remove.isPending}
            onClick={() =>
              remove.mutate(undefined, {
                onSuccess() {
                  showToast(t.notes.deleted);
                  onClose();
                },
              })
            }
          >
            {t.notes.delete}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Ҷавоб ба Note паёми Direct мешавад (013-AC14).
export function ReplyNoteDialog({
  note,
  author,
  onClose,
}: {
  note: Note;
  author: Author;
  onClose: () => void;
}) {
  const t = useT();
  const client = useQueryClient();
  const [text, setText] = useState("");
  const last = useRef({ text: "", key: "" });
  const send = useMutation({
    mutationFn: (body: string) => {
      // Як калид барои як матн: такрор паёми дуюм намесозад.
      if (last.current.text !== body)
        last.current = { text: body, key: crypto.randomUUID() };
      return api(`/notes/${note.id}/reply`, {
        method: "POST",
        body: { body, clientMessageId: last.current.key },
      });
    },
    onSuccess() {
      showToast(t.notes.sent);
      refreshChats(client);
      onClose();
    },
    onError: useFail(),
  });
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={`@${author.username}`} className={SMALL_DIALOG}>
        <form
          className="flex flex-col gap-4 p-5"
          onSubmit={(event) => {
            event.preventDefault();
            if (text.trim() && !send.isPending) send.mutate(text.trim());
          }}
        >
          <Bubble note={note} author={author} />
          <input
            autoFocus
            value={text}
            maxLength={1000}
            aria-label={t.notes.reply}
            placeholder={t.notes.reply}
            onChange={(event) => setText(event.target.value)}
            className={FIELD}
          />
          <Button
            type="submit"
            size="profile"
            disabled={!text.trim()}
            pending={send.isPending}
          >
            {t.notes.send}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
