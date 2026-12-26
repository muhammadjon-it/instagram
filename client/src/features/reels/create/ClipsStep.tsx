"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Select } from "@/shared/ui/select";
import type { Clip, Transition } from "../api";
import {
  addClips,
  CLIP_ACCEPT,
  clipLength,
  clipsLength,
  MAX_CLIPS,
  MAX_TOTAL_MS,
  moveClip,
  removeClip,
  SPEEDS,
  TRANSITIONS,
  updateClip,
} from "./clips";
import { CoverPicker, seconds } from "./CoverPicker";
import { change, chooseCover, useReelCreate } from "./reelStore";
import { Track } from "./Track";

// Тугмаи илова: дар ин қадам ва дар буридани як видео якхела.
export function AddClip() {
  const t = useT();
  const words = t.reelExtras;
  const input = useRef<HTMLInputElement>(null);
  const reading = useReelCreate((state) => state.reading);
  return (
    <>
      <input
        ref={input}
        type="file"
        hidden
        multiple
        accept={CLIP_ACCEPT}
        aria-label={words.addClip}
        onChange={(event) => {
          addClips([...(event.target.files ?? [])]);
          event.target.value = "";
        }}
      />
      <Button
        variant="secondary"
        pending={reading}
        onClick={() => input.current?.click()}
      >
        <Plus className="size-4" aria-hidden="true" />
        {words.addClip}
      </Button>
    </>
  );
}

// Клипҳо: тартиб, қисм, суръат ва гузариш (022-AC1, AC2).
export function ClipsStep() {
  const t = useT();
  const words = t.reelExtras;
  const { clips, coverAtMs, coverFile, template } = useReelCreate();
  const total = clipsLength(clips);
  const limit = template?.slots.length ?? MAX_CLIPS;
  return (
    <div className="flex flex-col gap-5 p-4">
      <p role="status" className="text-sm text-muted">
        {words.total(clips.length, limit, seconds(total))}
      </p>
      {total > MAX_TOTAL_MS && (
        <p role="alert" className="text-sm text-danger-ink">
          {words.tooLong}
        </p>
      )}
      {template && clips.length < limit && (
        <p className="text-sm text-muted">
          {words.slotsLeft(limit - clips.length)}
        </p>
      )}
      <ol className="flex flex-col divide-y divide-line">
        {clips.map((clip, index) => (
          <Row
            key={clip.key}
            clip={clip}
            index={index}
            last={index === clips.length - 1}
          />
        ))}
      </ol>
      {clips.length < limit && (
        <div>
          <AddClip />
        </div>
      )}
      <section>
        <h3 className="pb-2 text-sm font-semibold">{t.reels.create.cover}</h3>
        <CoverPicker
          frames={clips
            .filter((clip) => clip.isImage)
            .slice(0, 8)
            .map((clip) => clip.url)}
          length={total}
          atMs={coverAtMs}
          hasFile={coverFile !== null}
          onAt={(value) =>
            change({ coverAtMs: value, coverFile: null, look: value })
          }
          onFile={chooseCover}
        />
      </section>
    </div>
  );
}

function Row({
  clip,
  index,
  last,
}: {
  clip: Clip;
  index: number;
  last: boolean;
}) {
  const t = useT();
  const words = t.reelExtras;
  const [open, setOpen] = useState(false);
  const name = words.clip(index + 1);
  const update = (patch: Partial<Clip>) => updateClip(clip.key, patch);
  return (
    <li className="flex flex-col gap-3 py-3">
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left"
        >
          <span className="size-11 shrink-0 overflow-hidden rounded-lg bg-surface">
            {clip.isImage ? (
              <img src={clip.url} alt="" className="size-full object-cover" />
            ) : (
              <video
                src={`${clip.url}#t=${clip.startMs / 1000 + 0.1}`}
                muted
                playsInline
                preload="metadata"
                className="size-full object-cover"
              />
            )}
          </span>
          <span className="min-w-0 text-sm">
            <span className="block font-semibold">{name}</span>
            <span className="block text-muted">
              {t.reels.create.length(seconds(clipLength(clip)))}
              {clip.speed !== 1 && ` · ${clip.speed}x`}
            </span>
          </span>
        </button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={words.up(index + 1)}
          disabled={index === 0}
          onClick={() => moveClip(index, -1)}
        >
          <ArrowUp className="size-4" aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={words.down(index + 1)}
          disabled={last}
          onClick={() => moveClip(index, 1)}
        >
          <ArrowDown className="size-4" aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={words.remove(index + 1)}
          onClick={() => removeClip(clip.key)}
        >
          <Trash2 className="size-4" aria-hidden="true" />
        </Button>
      </div>
      {open && (
        <div role="group" aria-label={name} className="flex flex-col gap-3">
          <Track
            labels={
              clip.isImage
                ? [words.shown]
                : [t.reels.create.start, t.reels.create.end]
            }
            values={clip.isImage ? [clip.endMs] : [clip.startMs, clip.endMs]}
            max={clip.durationMs}
            gap={clip.isImage ? 0 : 1}
            text={(value) => seconds(value)}
            onChange={(values) =>
              update(
                clip.isImage
                  ? { endMs: Math.max(500, values[0]) }
                  : { startMs: values[0], endMs: values[1] },
              )
            }
          />
          {!clip.isImage && (
            <label className="flex items-center justify-between gap-3 text-sm">
              {words.speed}
              <Select
                value={clip.speed}
                onChange={(event) =>
                  update({ speed: Number(event.target.value) })
                }
              >
                {SPEEDS.map((speed) => (
                  <option key={speed} value={speed}>
                    {speed}x
                  </option>
                ))}
              </Select>
            </label>
          )}
          {index > 0 && (
            <label className="flex items-center justify-between gap-3 text-sm">
              {words.transition}
              <Select
                value={clip.transition}
                onChange={(event) =>
                  update({ transition: event.target.value as Transition })
                }
              >
                {TRANSITIONS.map((name) => (
                  <option key={name} value={name}>
                    {words.transitions[name]}
                  </option>
                ))}
              </Select>
            </label>
          )}
        </div>
      )}
    </li>
  );
}
