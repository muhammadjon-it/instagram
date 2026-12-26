"use client";

import { Pin as PinIcon } from "lucide-react";
import { useT } from "@/shared/i18n/LocaleProvider";
import type { Pin } from "./api";
import { useSnippet } from "./people";

// То 3 паёми маҳкам, барои ҳама якхела. Пахш ба ҷойи паём мебарад (R-173).
export function PinBar({
  pins,
  onJump,
}: {
  pins: Pin[];
  onJump: (seq: number) => void;
}) {
  const words = useT().chatCards;
  const snippet = useSnippet();
  if (!pins.length) return null;
  return (
    <ul
      aria-label={words.pins}
      className="shrink-0 divide-y divide-line border-b border-line text-sm"
    >
      {pins.map((pin) => (
        <li key={pin.id}>
          <button
            type="button"
            onClick={() => onJump(pin.seq)}
            className="flex min-h-10 w-full items-center gap-2 px-4 text-left -outline-offset-2 hover:bg-surface"
          >
            <PinIcon
              className="size-4 shrink-0 text-muted"
              aria-hidden="true"
            />
            <span className="min-w-0 truncate">{pin.body ?? snippet(pin)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
