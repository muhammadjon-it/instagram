"use client";

import { Switch } from "radix-ui";

// Сатр бо калиди фаъол/хомӯш.
export function Toggle({
  label,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex min-h-11 items-center justify-between gap-4">
      {label}
      <Switch.Root
        checked={checked}
        disabled={disabled}
        onCheckedChange={onChange}
        className="h-6 w-11 shrink-0 rounded-full bg-muted p-0.5 transition-colors duration-150 disabled:opacity-50 data-[state=checked]:bg-primary"
      >
        <Switch.Thumb className="block size-5 rounded-full bg-white transition-transform duration-150 data-[state=checked]:translate-x-5" />
      </Switch.Root>
    </label>
  );
}
