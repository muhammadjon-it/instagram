"use client";

import { cn } from "cn";
import type { ElementInput } from "./api";

// Рӯйхат бо сервер (storyElements.js) якхела аст. Андоза бо cqw: ҷой ва калонӣ дар ҳар экран як аст.
export const FONTS = {
  classic: "font-sans font-semibold",
  serif: "font-serif",
  typewriter: "font-mono",
  handwriting: "font-[cursive]",
  strong: "font-sans font-black uppercase",
} as const;
export type Font = keyof typeof FONTS;
export const COLORS = [
  "#ffffff",
  "#000000",
  "#ed4956",
  "#fd8d32",
  "#fdcb5c",
  "#70c050",
  "#3897f0",
  "#a307ba",
];

export const StoryText = ({
  element: { text, font, color, background, size },
}: {
  element: Extract<ElementInput, { kind: "TEXT" }>;
}) => (
  <p
    className={cn(
      "w-max max-w-[88cqw] rounded-[2cqw] px-[2.5cqw] py-[1.2cqw] text-center leading-tight break-words whitespace-pre-wrap",
      FONTS[font],
    )}
    style={{
      color,
      background: background ?? undefined,
      fontSize: `${6 * size}cqw`,
    }}
  >
    {text}
  </p>
);

export function ColorRow({
  label,
  value,
  none,
  onChange,
}: {
  label: string;
  value: string | null;
  none?: string;
  onChange: (color: string | null) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {none && (
        <button
          type="button"
          aria-pressed={value === null}
          onClick={() => onChange(null)}
          className={cn(
            "h-9 rounded-full bg-secondary px-3 text-sm",
            value === null && "outline-2 outline-primary",
          )}
        >
          {none}
        </button>
      )}
      {COLORS.map((color) => (
        <button
          key={color}
          type="button"
          aria-label={`${label}: ${color}`}
          aria-pressed={value === color}
          onClick={() => onChange(color)}
          className={cn(
            "size-9 rounded-full border border-line",
            value === color && "outline-2 outline-offset-2 outline-primary",
          )}
          style={{ background: color }}
        />
      ))}
    </div>
  );
}
