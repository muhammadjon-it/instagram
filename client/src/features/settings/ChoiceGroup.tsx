"use client";

import { useId } from "react";

// Интихоби якто аз чандто: radio-и худи браузер, бо клавиатура ва экранхон кор мекунад.
export function ChoiceGroup<T extends string>({
  legend,
  value,
  options,
  onChange,
}: {
  legend: string;
  value: T | null;
  options: { value: T; label: string; hint?: string; lang?: string }[];
  onChange: (value: T) => void;
}) {
  const name = useId();
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">{legend}</legend>
      <div className="overflow-hidden rounded-xl border border-line">
        {options.map((option) => (
          <label
            key={option.value}
            className="flex min-h-13 cursor-pointer items-center justify-between gap-4 border-line px-4 py-2 not-last:border-b hover:bg-surface has-focus-visible:bg-surface"
          >
            <span className="min-w-0">
              <span lang={option.lang}>{option.label}</span>
              {option.hint && (
                <span className="block text-sm text-ink/75">{option.hint}</span>
              )}
            </span>
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              className="size-5 shrink-0 accent-primary"
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
