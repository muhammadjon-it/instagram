"use client";

import Link from "next/link";
import type { ComponentProps } from "react";

// Дар офлайн пахш кор намекунад: вагарна ба ҷойи саҳифаи кушода саҳифаи хатои браузер мебарояд.
export function SafeLink({ onClick, ...props }: ComponentProps<typeof Link>) {
  return (
    <Link
      onClick={(event) => {
        if (!navigator.onLine) event.preventDefault();
        else onClick?.(event);
      }}
      {...props}
    />
  );
}
