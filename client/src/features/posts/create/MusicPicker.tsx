"use client";

import { useQuery } from "@tanstack/react-query";
import { Music2 } from "lucide-react";
import { useState } from "react";
import { useDebounced } from "@/features/interactions/AccountPicker";
import { AudioButton } from "@/features/reels/AudioButton";
import { audioTitle } from "@/features/reels/audioTitle";
import { api } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { Input } from "@/shared/ui/input";
import type { Audio } from "../api";

export type Music = { audio: Audio; startMs: number };

// Мусиқии пост ва Story: ҷустуҷӯ, шунидан ва интихоби порча (017-AC11).
export function MusicRow({
  music,
  onChange,
}: {
  music: Music | null;
  onChange: (music: Music | null) => void;
}) {
  const t = useT();
  const words = t.extras;
  const [open, setOpen] = useState(false);
  const length = Math.max(
    0,
    Math.floor((music?.audio.durationMs ?? 0) / 1000) - 1,
  );
  return (
    <div className="flex flex-col gap-2">
      <div className="flex min-h-11 items-center gap-2">
        {music ? (
          <>
            <AudioButton audio={music.audio} />
            <span className="min-w-0 flex-1 truncate text-sm font-semibold">
              {audioTitle(t, music.audio)}
            </span>
            <Button
              variant="ghost"
              size="default"
              onClick={() => onChange(null)}
            >
              {words.removeMusic}
            </Button>
          </>
        ) : (
          <Button variant="ghost" size="default" onClick={() => setOpen(true)}>
            <Music2 className="size-4" aria-hidden="true" />
            {words.addMusic}
          </Button>
        )}
      </div>
      {music && length > 0 && (
        <label className="flex items-center gap-3 text-sm text-muted">
          <span className="shrink-0">
            {words.startAt} {Math.floor(music.startMs / 1000)}
          </span>
          <input
            type="range"
            min={0}
            max={length}
            value={Math.floor(music.startMs / 1000)}
            className="h-11 min-w-0 flex-1"
            onChange={(event) =>
              onChange({ ...music, startMs: Number(event.target.value) * 1000 })
            }
          />
        </label>
      )}
      {open && (
        <Tracks
          onClose={() => setOpen(false)}
          onChoose={(audio) => {
            onChange({ audio, startMs: 0 });
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}

function Tracks({
  onChoose,
  onClose,
}: {
  onChoose: (audio: Audio) => void;
  onClose: () => void;
}) {
  const t = useT();
  const words = t.extras;
  const [text, setText] = useState("");
  const q = useDebounced(text.trim());
  const { data } = useQuery({
    queryKey: ["audio-list", q],
    queryFn: () =>
      api<{ library: Audio[]; own: Audio[] }>(
        `/audio?q=${encodeURIComponent(q)}`,
      ),
  });
  const list = (title: string, tracks: Audio[] = []) =>
    tracks.length > 0 && (
      <section aria-label={title}>
        <h3 className="py-2 text-sm font-semibold">{title}</h3>
        <ul>
          {tracks.map((audio) => (
            <li key={audio.id} className="flex min-h-14 items-center gap-3">
              <AudioButton audio={audio} />
              <button
                type="button"
                aria-label={words.choose(audioTitle(t, audio))}
                className="min-h-11 min-w-0 flex-1 truncate text-left text-sm"
                onClick={() => onChoose(audio)}
              >
                {audioTitle(t, audio)}
              </button>
            </li>
          ))}
        </ul>
      </section>
    );
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={words.music} className="md:w-[400px]">
        <div className="max-h-[60dvh] overflow-y-auto p-4">
          <Input
            type="search"
            value={text}
            aria-label={words.musicSearch}
            placeholder={words.musicSearch}
            onChange={(event) => setText(event.target.value)}
          />
          {list(words.library, data?.library)}
          {list(words.myAudio, data?.own)}
          {data && !data.library.length && !data.own.length && (
            <p className="py-4 text-sm text-muted">{words.nothing}</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
