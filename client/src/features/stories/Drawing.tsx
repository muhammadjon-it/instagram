"use client";

import { useRef, useState, type PointerEvent } from "react";
import type { ElementInput, Stroke } from "./api";
import { saveElement, useComposer } from "./composerStore";

const WIDTH = 900;
const HEIGHT = 1600;
const NEAR = 0.004;
const MAX_STROKES = 200;
const MAX_POINTS = 6000;

// Хатҳо бо ҳиссаи чорчӯба: дар ҳар экран дар ҳамон ҷой (020-AC8).
export function Strokes({ strokes }: { strokes: Stroke[] }) {
  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      data-element="DRAW"
      className="pointer-events-none absolute inset-0 z-10 size-full"
    >
      {strokes.map(({ color, width, points }, index) => (
        <polyline
          key={index}
          points={Array.from(
            { length: points.length / 2 },
            (_, i) => `${points[i * 2] * WIDTH},${points[i * 2 + 1] * HEIGHT}`,
          ).join(" ")}
          fill="none"
          stroke={color}
          strokeWidth={width * WIDTH}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}

type Draw = Extract<ElementInput, { kind: "DRAW" }>;
export const drawOf = (elements: { key: string; element: ElementInput }[]) =>
  elements.find(({ element }) => element.kind === "DRAW") as
    { key: string; element: Draw } | undefined;

// Тахтаи расм болои пешнамоиш. Ҳар хат як қадами Undo аст.
export function DrawBoard({ color, width }: { color: string; width: number }) {
  const found = useComposer((state) => drawOf(state.elements));
  const [line, setLine] = useState<number[] | null>(null);
  const latest = useRef<number[]>([]);
  const strokes = found?.element.strokes ?? [];
  const used = strokes.reduce((sum, s) => sum + s.points.length / 2, 0);
  const pointOf = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const part = (value: number) => Math.min(1, Math.max(0, value));
    return [
      part((event.clientX - box.left) / box.width),
      part((event.clientY - box.top) / box.height),
    ];
  };
  const change = (points: number[]) => {
    latest.current = points;
    setLine(points);
  };
  const finish = () => {
    if (!line) return;
    const points = latest.current;
    setLine(null);
    saveElement(found?.key ?? null, {
      kind: "DRAW",
      ...(found?.element.id && { id: found.element.id }),
      x: 0,
      y: 0,
      // Як пахши оддӣ нуқта мегузорад.
      strokes: [
        ...strokes,
        {
          color,
          width,
          points: points.length > 2 ? points : [...points, ...points],
        },
      ],
    });
  };
  return (
    <div
      data-draw-board
      className="absolute inset-0 z-30 cursor-crosshair touch-none"
      onPointerDown={(event) => {
        if (strokes.length >= MAX_STROKES || used >= MAX_POINTS - 10) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        change(pointOf(event));
      }}
      onPointerMove={(event) => {
        if (!line) return;
        const old = latest.current;
        const [x, y] = pointOf(event);
        const far = Math.hypot(x - old.at(-2)!, y - old.at(-1)!) > NEAR;
        if (far && used + old.length / 2 < MAX_POINTS) change([...old, x, y]);
      }}
      onPointerUp={finish}
      onPointerCancel={finish}
    >
      {line && (
        <Strokes
          strokes={[
            {
              color,
              width,
              points: line.length > 2 ? line : [...line, ...line],
            },
          ]}
        />
      )}
    </div>
  );
}
