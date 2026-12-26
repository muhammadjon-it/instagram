"use client";

import { cn } from "cn";
import { MapPin } from "lucide-react";
import { useT } from "@/shared/i18n/LocaleProvider";
import type { Messages } from "@/shared/i18n/messages";
import { audioTitle } from "@/features/reels/audioTitle";
import type { Note } from "./api";

// Рангҳои ҳубоб. Номҳо бо сервер (services/note.js) якхелаанд.
export const COLORS = {
  sunset: "bg-linear-to-br from-[#c2410c] to-[#be123c] text-white",
  berry: "bg-linear-to-br from-[#a21caf] to-[#6d28d9] text-white",
  ocean: "bg-linear-to-br from-[#0369a1] to-[#1d4ed8] text-white",
  forest: "bg-linear-to-br from-[#15803d] to-[#0f766e] text-white",
  night: "bg-linear-to-br from-[#334155] to-[#0f172a] text-white",
} as const;
export type NoteColor = keyof typeof COLORS;

type Content = Pick<Note, "body" | "audio" | "place" | "sticker">;

// Як сатр барои экранхон: матн, мусиқӣ ва ҷой.
export const noteLabel = (t: Messages, note: Content) =>
  [
    note.body,
    note.audio && `♪ ${audioTitle(t, note.audio)}`,
    note.place,
    note.sticker && t.notes.sticker,
  ]
    .filter(Boolean)
    .join(", ");

// Се сутунчаи ҳаракаткунанда, мисли Instagram.
export const Bars = ({ className }: { className?: string }) => (
  <span
    aria-hidden="true"
    className={cn("inline-flex h-2.5 shrink-0 items-end gap-px", className)}
  >
    {[0, 1, 2].map((bar) => (
      <span
        key={bar}
        className="h-full w-0.5 origin-bottom animate-[note-bar_0.9s_ease-in-out_infinite_alternate] rounded-full bg-current motion-reduce:animate-none"
        style={{ animationDelay: `${bar * -0.35}s` }}
      />
    ))}
  </span>
);

export const MusicLine = ({ audio }: { audio: NonNullable<Note["audio"]> }) => {
  const t = useT();
  return (
    <span className="flex max-w-full items-center justify-center gap-1 font-semibold">
      <Bars />
      <span className="truncate">{audioTitle(t, audio)}</span>
    </span>
  );
};
export const PlaceLine = ({ place }: { place: string }) => (
  <span className="flex max-w-full items-center justify-center gap-0.5 opacity-80">
    <MapPin className="size-[1em] shrink-0" aria-hidden="true" />
    <span className="truncate">{place}</span>
  </span>
);

// Дарунаи ҳубоб дар Messages, профил ва равзанаҳо.
export function NoteContent({
  note,
  large = false,
}: {
  note: Content;
  large?: boolean;
}) {
  return (
    <span className="flex max-w-full min-w-0 flex-col items-center">
      {note.sticker && (
        <img
          src={`/stickers/${note.sticker}.svg`}
          alt=""
          className={large ? "size-14" : "size-6"}
        />
      )}
      {note.audio && <MusicLine audio={note.audio} />}
      {note.body && (
        <span
          className={cn(
            "max-w-full min-w-0 break-words",
            !large &&
              (note.audio || note.place ? "line-clamp-1" : "line-clamp-2"),
          )}
        >
          {note.body}
        </span>
      )}
      {note.place && <PlaceLine place={note.place} />}
    </span>
  );
}
