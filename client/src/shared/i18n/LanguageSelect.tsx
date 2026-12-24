"use client";

import { useLocale, useT } from "./LocaleProvider";
import type { Locale } from "./locale";

// Номи ҳар забон ба худи ҳамон забон аст, то онро ҳар кас шиносад.
const names: Record<Locale, string> = {
  tg: "Тоҷикӣ",
  ru: "Русский",
  en: "English",
};

export function LanguageSelect() {
  const { locale, setLocale } = useLocale();
  const t = useT();
  return (
    <select
      aria-label={t.common.language}
      value={locale}
      onChange={(event) => setLocale(event.target.value as Locale)}
    >
      {Object.entries(names).map(([value, name]) => (
        <option key={value} value={value} lang={value}>
          {name}
        </option>
      ))}
    </select>
  );
}
