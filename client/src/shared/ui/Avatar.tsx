"use client";

import { cn } from "cn";
import { useState } from "react";

// Акси профил. Бе акс, ё агар он кушода нашавад, доира бо ҳарфи аввал.
export function Avatar({
  name,
  mediaId,
  className,
}: {
  name: string;
  mediaId?: string | null;
  className?: string;
}) {
  const [broken, setBroken] = useState<string | null>(null);
  return (
    <span
      aria-hidden="true"
      className={cn(
        // align-top: вагарна дар зери қуттии inline ҷойи холии хати матн мемонад ва тугмаи атрофаш баландтар мешавад.
        "inline-flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-line align-top font-semibold text-ink uppercase",
        className,
      )}
    >
      {mediaId && broken !== mediaId ? (
        <img
          src={`/api/media/${mediaId}`}
          alt=""
          className="block size-full object-cover"
          onError={() => setBroken(mediaId)}
          // Саҳифа аз сервер меояд: акс метавонад пеш аз React ноком шавад ва onError намеояд.
          ref={(img) => {
            if (img?.complete && !img.naturalWidth) setBroken(mediaId);
          }}
        />
      ) : (
        [...name][0]
      )}
    </span>
  );
}
