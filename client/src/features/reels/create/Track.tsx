"use client";

import { cn } from "cn";
import { Slider } from "radix-ui";
import type { ReactNode } from "react";

// Лағжонак бо як ё ду даста. Тирчаҳо, Home, End ва ангуштро Radix идора мекунад.
export function Track({
  labels,
  values,
  max,
  step = 100,
  gap = 0,
  text,
  onChange,
  children,
}: {
  labels: string[]; // номи ҳар даста барои экранхон
  values: number[];
  max: number;
  step?: number;
  gap?: number; // фарқи камтарини ду даста, бо қадамҳо
  text: (value: number) => string;
  onChange: (values: number[]) => void;
  children?: ReactNode; // навори кадрҳо: дастаҳо болои он меистанд
}) {
  const film = Boolean(children);
  return (
    <Slider.Root
      value={values}
      min={0}
      max={max}
      step={step}
      minStepsBetweenThumbs={gap}
      onValueChange={onChange}
      className={cn(
        "relative flex w-full touch-none items-center select-none",
        film ? "h-16" : "h-11",
      )}
    >
      {children}
      <Slider.Track
        className={cn(
          "relative w-full grow overflow-hidden",
          film ? "h-16 rounded-lg" : "h-1 rounded-full bg-line",
        )}
      >
        <Slider.Range
          className={cn(
            "absolute h-full",
            !film
              ? "bg-ink"
              : values.length > 1 && "rounded-lg border-y-3 border-ink",
          )}
        />
      </Slider.Track>
      {values.map((value, index) => (
        <Slider.Thumb
          key={index}
          aria-label={labels[index]}
          aria-valuetext={text(value)}
          className={cn(
            "block shadow-md outline-offset-2",
            film
              ? "h-17 w-3 rounded-md border border-line bg-white"
              : "size-5 rounded-full border border-line bg-white",
          )}
        />
      ))}
    </Slider.Root>
  );
}

export const Film = ({
  frames,
  children,
}: {
  frames: string[];
  children?: ReactNode;
}) => (
  <span
    aria-hidden="true"
    className="absolute inset-0 flex overflow-hidden rounded-lg bg-surface"
  >
    {frames.map((frame, index) => (
      <img
        key={index}
        src={frame}
        alt=""
        className="h-full min-w-0 flex-1 object-cover"
      />
    ))}
    {children}
  </span>
);
