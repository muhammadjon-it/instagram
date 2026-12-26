"use client";

import { useT } from "@/shared/i18n/LocaleProvider";

// Расмҳо: client/public/stickers/. Рӯйхат бо сервер (storyElements.js) якхела аст.
export const STICKERS = [
  "heart",
  "star",
  "fire",
  "sun",
  "smile",
  "flower",
  "crown",
  "bolt",
  "balloon",
  "coffee",
] as const;

export const StickerImage = ({
  sticker,
  scale,
}: {
  sticker: string;
  scale: number;
}) => (
  <img
    src={`/stickers/${sticker}.svg`}
    alt={sticker}
    draggable={false}
    style={{ width: `${20 * scale}cqw` }}
  />
);

export function StickerPicker({
  onChoose,
  disabled,
}: {
  onChoose: (sticker: string) => void;
  disabled: boolean;
}) {
  const t = useT();
  return (
    <section aria-label={t.extras.stickers}>
      <h3 className="pb-2 text-sm font-semibold">{t.extras.stickers}</h3>
      <div className="flex flex-wrap gap-2">
        {STICKERS.map((sticker) => (
          <button
            key={sticker}
            type="button"
            disabled={disabled}
            aria-label={t.extras.addSticker(sticker)}
            className="flex size-11 items-center justify-center rounded-lg bg-surface disabled:opacity-40"
            onClick={() => onChoose(sticker)}
          >
            <img src={`/stickers/${sticker}.svg`} alt="" className="size-8" />
          </button>
        ))}
      </div>
    </section>
  );
}
