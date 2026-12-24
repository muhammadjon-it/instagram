export const locales = ["tg", "ru", "en"] as const;

export type Locale = (typeof locales)[number];

export const LOCALE_COOKIE = "ig_lang";

const toLocale = (value?: string | null) =>
  locales.find((locale) => locale === value);

// Интихоби худи корбар, баъд забони якуми браузер, баъд тоҷикӣ.
export function pickLocale(
  saved?: string | null,
  acceptLanguage?: string | null,
): Locale {
  const browser = acceptLanguage?.match(/^\s*([a-z]+)/i)?.[1].toLowerCase();
  return toLocale(saved) ?? toLocale(browser) ?? "tg";
}
