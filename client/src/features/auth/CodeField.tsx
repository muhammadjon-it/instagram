"use client";

import type { ComponentProps } from "react";
import { Field } from "@/shared/ui/input";

// Майдони рамз: танҳо рақамҳо.
export function CodeField({
  length = 6,
  onChange,
  ...props
}: Omit<ComponentProps<typeof Field>, "onChange"> & {
  length?: number;
  onChange: (code: string) => void;
}) {
  return (
    <Field
      name="code"
      inputMode="numeric"
      autoComplete="one-time-code"
      autoFocus
      onChange={(event) =>
        onChange(event.target.value.replace(/\D/g, "").slice(0, length))
      }
      {...props}
    />
  );
}
