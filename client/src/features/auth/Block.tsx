"use client";

import { useState } from "react";
import type { ApiError } from "@/shared/api/client";
import { useT } from "@/shared/i18n/LocaleProvider";
import { formatTime, useCountdown } from "./useCountdown";

// Манъи муваққатӣ (R-135): тугма хомӯш ва вақти боқимонда намоён.
export function useBlock(error: ApiError | null = null) {
  const [until, setUntil] = useState(() =>
    error?.retryAfterSeconds ? Date.now() + error.retryAfterSeconds * 1000 : 0,
  );
  return {
    left: useCountdown(until),
    onError(failure: ApiError) {
      if (failure.retryAfterSeconds)
        setUntil(Date.now() + failure.retryAfterSeconds * 1000);
    },
  };
}

export function Wait({ left }: { left: number }) {
  const t = useT();
  if (!left) return null;
  return (
    <p className="px-1 text-sm text-muted tabular-nums">
      {t.auth.wait(formatTime(left))}
    </p>
  );
}
