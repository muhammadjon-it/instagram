"use client";

import { useRef } from "react";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import {
  changeItem,
  chosenAspect,
  RATIOS,
  useCreate,
  type Item,
  type Ratio,
} from "./createStore";
import { moveCrop, previewStyle } from "./crop";
import { cssFilter, tint } from "./looks";

const KEYS: Record<string, [number, number]> = {
  ArrowLeft: [-0.05, 0],
  ArrowRight: [0.05, 0],
  ArrowUp: [0, -0.05],
  ArrowDown: [0, 0.05],
};

export function Preview({ item, aspect }: { item: Item; aspect: number }) {
  const t = useT();
  if (!item.size)
    return (
      <p className="flex size-full items-center justify-center p-4 text-center text-sm text-muted">
        {t.posts.create.noPreview}
      </p>
    );
  const style = {
    ...previewStyle(item.size, aspect, item.crop),
    filter: cssFilter(item.look) || undefined,
  };
  const colour = tint(item.look);
  const className = "pointer-events-none absolute max-w-none";
  return item.isVideo ? (
    <video
      src={`${item.url}#t=0.1`}
      muted
      playsInline
      preload="metadata"
      style={style}
      className={className}
    />
  ) : (
    <>
      <img
        src={item.url}
        alt={item.file.name}
        draggable={false}
        style={style}
        className={className}
      />
      {colour && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 mix-blend-soft-light"
          style={{ background: colour }}
        />
      )}
    </>
  );
}

export function CropStep() {
  const t = useT();
  const { items, selected, ratio } = useCreate();
  const last = useRef<{ x: number; y: number } | null>(null);
  const item = items[selected];
  const aspect = chosenAspect(ratio, items) ?? 1;
  if (!item) return null;
  const move = (dx: number, dy: number) =>
    item.size &&
    changeItem(item.key, {
      crop: moveCrop(item.size, aspect, item.crop, dx, dy),
    });
  return (
    <div className="flex flex-col gap-2">
      <div
        role="group"
        tabIndex={0}
        aria-label={t.posts.create.frame}
        className="relative isolate mx-auto cursor-move touch-none overflow-hidden bg-surface select-none"
        style={{
          aspectRatio: aspect,
          width: `min(100%, calc(min(366px, 42dvh) * ${aspect}))`,
        }}
        onKeyDown={(event) => {
          const step = KEYS[event.key];
          if (!step) return;
          event.preventDefault();
          move(...step);
        }}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          last.current = { x: event.clientX, y: event.clientY };
        }}
        onPointerMove={(event) => {
          if (!last.current) return;
          const { width, height } = event.currentTarget.getBoundingClientRect();
          move(
            (event.clientX - last.current.x) / width,
            (event.clientY - last.current.y) / height,
          );
          last.current = { x: event.clientX, y: event.clientY };
        }}
        onPointerUp={() => (last.current = null)}
        onPointerCancel={() => (last.current = null)}
      >
        <Preview item={item} aspect={aspect} />
      </div>
      <div
        role="group"
        aria-label={t.posts.create.ratio}
        className="flex flex-wrap justify-center gap-1.5 px-3 pt-1"
      >
        {(Object.keys(RATIOS) as Ratio[]).map((name) => (
          <Button
            key={name}
            variant={name === ratio ? "primary" : "secondary"}
            aria-pressed={name === ratio}
            onClick={() => useCreate.setState({ ratio: name })}
          >
            {name === "original" ? t.posts.create.original : name}
          </Button>
        ))}
      </div>
      <label className="flex items-center gap-3 px-4 text-sm">
        {t.posts.create.zoom}
        <input
          type="range"
          min={1}
          max={3}
          step={0.05}
          value={item.crop.zoom}
          disabled={!item.size}
          className="h-11 min-w-0 flex-1 accent-primary"
          onChange={(event) =>
            changeItem(item.key, {
              crop: { ...item.crop, zoom: Number(event.target.value) },
            })
          }
        />
      </label>
    </div>
  );
}
