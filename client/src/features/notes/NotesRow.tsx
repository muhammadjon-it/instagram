"use client";

import { useState } from "react";
import { useMe } from "@/features/auth/session";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Avatar } from "@/shared/ui/Avatar";
import { useNotes, type Author, type Note } from "./api";
import { OwnNoteDialog, ReplyNoteDialog } from "./NoteDialogs";

const CELL =
  "relative flex w-22 flex-col items-center gap-1.5 rounded-xl px-1 pt-7 pb-1 text-xs -outline-offset-2";
const BUBBLE =
  "absolute top-0 left-1/2 z-10 line-clamp-2 max-w-21 -translate-x-1/2 rounded-2xl border border-line bg-popover px-2.5 py-1.5 text-center text-[11px] leading-tight break-words shadow-sm";

// Болои Messages: аввал Note-и худ, баъд дӯстон (013-AC13).
export function NotesRow() {
  const t = useT();
  const me = useMe();
  const { data } = useNotes();
  const [own, setOwn] = useState(false);
  const [reply, setReply] = useState<(Note & { author: Author }) | null>(null);
  const mine = data?.own ?? null;
  return (
    <section aria-label={t.notes.title} className="shrink-0">
      <ul className="flex min-h-32 gap-1 overflow-x-auto px-3 pt-1 [scrollbar-width:none]">
        <li className="shrink-0">
          <button
            type="button"
            disabled={!data}
            aria-label={mine ? t.notes.own(mine.body) : t.notes.leave}
            className={CELL}
            onClick={() => setOwn(true)}
          >
            <span className={mine ? BUBBLE : `${BUBBLE} text-muted`}>
              {mine ? mine.body : t.notes.leave}
            </span>
            <Avatar
              name={me.username}
              mediaId={me.avatarMediaId}
              className="size-16 text-2xl"
            />
            <span className="w-full truncate text-center text-muted">
              {t.notes.yours}
            </span>
          </button>
        </li>
        {data?.notes.map((note) => (
          <li key={note.id} className="shrink-0">
            <button
              type="button"
              aria-label={t.notes.from(note.author.username, note.body)}
              className={CELL}
              onClick={() => setReply(note)}
            >
              <span className={BUBBLE}>{note.body}</span>
              <Avatar
                name={note.author.username}
                mediaId={note.author.avatarMediaId}
                className="size-16 text-2xl"
              />
              <span className="w-full truncate text-center">
                {note.author.username}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {own && <OwnNoteDialog note={mine} onClose={() => setOwn(false)} />}
      {reply && (
        <ReplyNoteDialog
          note={reply}
          author={reply.author}
          onClose={() => setReply(null)}
        />
      )}
    </section>
  );
}
