"use client";

import { useId, useState } from "react";
import { months } from "@/shared/i18n/dates";
import { useLocale, useT } from "@/shared/i18n/LocaleProvider";
import { FieldError } from "@/shared/ui/input";
import { Select } from "@/shared/ui/select";

const pad = (value: string) => value.padStart(2, "0");
const range = (length: number, from: (index: number) => number) =>
  Array.from({ length }, (_, index) => String(from(index)));

// Рӯз, моҳ ва сол. onChange санаи пурра ("2001-03-05") ё "" медиҳад.
export function BirthDateField({
  error,
  onChange,
}: {
  error?: string;
  onChange: (value: string) => void;
}) {
  const t = useT();
  const { locale } = useLocale();
  const id = useId();
  const [date, setDate] = useState({ day: "", month: "", year: "" });
  const year = new Date().getFullYear();
  const parts = [
    {
      name: "day",
      label: t.auth.day,
      options: range(31, (i) => i + 1).map((value) => [value, value]),
    },
    {
      name: "month",
      label: t.auth.month,
      options: months[locale].map((name, i) => [String(i + 1), name]),
    },
    {
      name: "year",
      label: t.auth.year,
      options: range(year - 1899, (i) => year - i).map((v) => [v, v]),
    },
  ] as const;

  function change(name: string, value: string) {
    const next = { ...date, [name]: value };
    setDate(next);
    const full = next.day && next.month && next.year;
    onChange(full ? `${next.year}-${pad(next.month)}-${pad(next.day)}` : "");
  }

  return (
    <fieldset aria-describedby={error ? `${id}-error` : undefined}>
      <legend className="mb-1.5 px-1 text-sm text-muted">
        {t.auth.birthDate}
      </legend>
      <div className="grid grid-cols-[1.05fr_1.55fr_1.05fr] gap-2">
        {parts.map(({ name, label, options }) => (
          <Select
            key={name}
            aria-label={label}
            aria-invalid={error ? true : undefined}
            value={date[name]}
            onChange={(event) => change(name, event.target.value)}
            className="h-15 pr-8 pl-3"
          >
            <option value="" disabled>
              {label}
            </option>
            {options.map(([value, text]) => (
              <option key={value} value={value}>
                {text}
              </option>
            ))}
          </Select>
        ))}
      </div>
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </fieldset>
  );
}
