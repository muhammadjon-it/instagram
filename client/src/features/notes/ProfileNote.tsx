"use client";

import { cn } from "cn";
import { useState } from "react";
import type { Profile } from "@/features/profile/useProfile";
import { useT } from "@/shared/i18n/LocaleProvider";
import { COLORS, NoteContent, noteLabel } from "./NoteContent";
import { OwnNoteDialog, ReplyNoteDialog } from "./NoteDialogs";

// Болои акси профил (R-153). Бегона ва касе, ки ҳуқуқ надорад, чизе намебинад.
export function ProfileNote({ profile }: { profile: Profile }) {
  const t = useT();
  const { note, isOwner } = profile;
  const [open, setOpen] = useState(false);
  if (!note && !isOwner) return null;
  const close = () => setOpen(false);
  return (
    <>
      <button
        type="button"
        aria-label={
          note
            ? isOwner
              ? t.notes.own(noteLabel(t, note))
              : t.notes.from(profile.username, noteLabel(t, note))
            : t.notes.leave
        }
        onClick={() => setOpen(true)}
        className={cn(
          "absolute -top-5 left-0 z-10 flex items-center justify-center rounded-2xl border border-line bg-popover px-2 text-center text-[11px] leading-tight shadow-sm hover:bg-surface",
          note
            ? "min-h-[41px] w-max max-w-23 py-1.5"
            : "h-[41px] w-18 text-muted",
          note?.color && COLORS[note.color],
        )}
      >
        {note ? <NoteContent note={note} /> : t.notes.leave}
      </button>
      {open &&
        (isOwner ? (
          <OwnNoteDialog note={note ?? null} onClose={close} />
        ) : (
          note && (
            <ReplyNoteDialog note={note} author={profile} onClose={close} />
          )
        ))}
    </>
  );
}
