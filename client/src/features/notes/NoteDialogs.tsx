"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { cn } from "cn";
import { MapPin } from "lucide-react";
import { useRef, useState } from "react";
import { useMe } from "@/features/auth/session";
import { refreshChats } from "@/features/direct/api";
import { useFail } from "@/features/interactions/api";
import { ListChoices } from "@/features/lists/ListChoices";
import { SMALL_DIALOG } from "@/features/profile/ConfirmDialog";
import { Toggle } from "@/features/profile/Toggle";
import { NoteComments } from "./NoteComments";
import { api } from "@/shared/api/client";
import { formatAgo } from "@/shared/i18n/dates";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { showToast } from "@/shared/ui/toast";
import {
  countCharacters,
  MAX_NOTE,
  useDeleteNote,
  useSaveNote,
  type Author,
  type Note,
  type NoteAudience,
} from "./api";

const FIELD =
  "h-11 w-full rounded-xl border border-line bg-transparent px-3 text-base md:text-sm";

const Bubble = ({ note, author }: { note: Note; author: Author }) => {
  const t = useT();
  const { locale } = useLocale();
  const { timeZone } = useMe();
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <p className="max-w-full rounded-3xl bg-secondary px-4 py-3 text-base break-words">
        {note.body}
      </p>
      <Avatar
        name={author.username}
        mediaId={author.avatarMediaId}
        className="size-20 text-3xl"
      />
      {note.place && (
        <p className="flex max-w-full items-center gap-1 text-sm break-words">
          <MapPin className="size-4 shrink-0" aria-hidden="true" />
          {note.place}
        </p>
      )}
      <time dateTime={note.createdAt} className="text-xs text-muted">
        {formatAgo(new Date(note.createdAt), locale, undefined, timeZone)}
        {" · "}
        {t.lists.note.left(
          Math.floor((Date.parse(note.expiresAt) - Date.now()) / 3_600_000),
        )}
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
  if (writing) return <WriteNote onClose={onClose} />;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={t.notes.yours} className={SMALL_DIALOG}>
        <div className="flex flex-col gap-4 p-5">
          {note && <Bubble note={note} author={me} />}
          {note?.commentsOn && <NoteComments noteId={note.id} />}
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

function WriteNote({ onClose }: { onClose: () => void }) {
  const t = useT();
  const save = useSaveNote();
  const [text, setText] = useState("");
  const [audience, setAudience] = useState<NoteAudience>("FRIENDS");
  const [listId, setListId] = useState<string | null>(null);
  const [place, setPlace] = useState("");
  const [commentsOn, setCommentsOn] = useState(false);
  const count = countCharacters(text.trim());
  const ready = count > 0 && count <= MAX_NOTE;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={t.notes.new} className={SMALL_DIALOG}>
        <form
          className="flex flex-col gap-4 p-5 text-sm"
          onSubmit={(event) => {
            event.preventDefault();
            if (!ready || save.isPending) return;
            save.mutate(
              {
                body: text.trim(),
                audience,
                commentsOn,
                ...(listId && { listId }),
                ...(place.trim() && { place: place.trim() }),
              },
              {
                onSuccess() {
                  showToast(t.notes.shared);
                  onClose();
                },
              },
            );
          }}
        >
          <div className="flex flex-col gap-1">
            <input
              autoFocus
              value={text}
              aria-label={t.notes.text}
              aria-describedby="note-hint"
              aria-invalid={count > MAX_NOTE || undefined}
              placeholder={t.notes.leave}
              onChange={(event) => setText(event.target.value)}
              className={FIELD}
            />
            <p
              id="note-hint"
              className="flex justify-between gap-2 text-xs text-muted"
            >
              {t.notes.hint}
              <span className={cn(count > MAX_NOTE && "text-danger-ink")}>
                {count}/{MAX_NOTE}
              </span>
            </p>
          </div>
          <fieldset>
            <legend className="font-semibold">{t.notes.audience}</legend>
            {(
              [
                ["FRIENDS", t.notes.friends],
                ["CLOSE_FRIENDS", t.notes.close],
              ] as const
            ).map(([value, label]) => (
              <label
                key={value}
                className="flex min-h-11 cursor-pointer items-center gap-3"
              >
                <input
                  type="radio"
                  name="note-audience"
                  checked={audience === value}
                  onChange={() => {
                    setAudience(value);
                    setListId(null);
                  }}
                  className="size-5 accent-primary"
                />
                {label}
              </label>
            ))}
            <ListChoices
              name="note-audience"
              value={listId}
              onChoose={(id) => {
                setAudience("LIST");
                setListId(id);
              }}
            />
          </fieldset>
          <input
            value={place}
            maxLength={60}
            aria-label={t.lists.note.place}
            placeholder={t.lists.note.place}
            onChange={(event) => setPlace(event.target.value)}
            className={FIELD}
          />
          <Toggle
            label={t.lists.note.comments}
            checked={commentsOn}
            onChange={setCommentsOn}
          />
          <Button
            type="submit"
            size="profile"
            disabled={!ready}
            pending={save.isPending}
          >
            {t.notes.share}
          </Button>
        </form>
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
        {note.commentsOn && (
          <div className="px-5 pt-5">
            <NoteComments noteId={note.id} />
          </div>
        )}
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
