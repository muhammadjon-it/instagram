"use client";

import { Select } from "@/shared/ui/select";
import { useLocale, useT } from "./LocaleProvider";
import type { Locale } from "./locale";

// Номи ҳар забон ба худи ҳамон забон аст, то онро ҳар кас шиносад.
export const localeNames: Record<Locale, string> = {
  tg: "Тоҷикӣ",
  ru: "Русский",
  en: "English",
};

export function LanguageSelect() {
  const { locale, setLocale } = useLocale();
  const t = useT();
  return (
    <Select
      aria-label={t.common.language}
      value={locale}
      onChange={(event) => setLocale(event.target.value as Locale)}
      className="border-transparent text-sm text-muted"
    >
      {Object.entries(localeNames).map(([value, name]) => (
        <option key={value} value={value} lang={value}>
          {name}
        </option>
      ))}
    </Select>
  );
}
