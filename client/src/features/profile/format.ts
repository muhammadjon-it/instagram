import type { Locale } from "@/shared/i18n/locale";

// 1 234, аз 10 000 боло кӯтоҳ: 12,3K
export const formatCount = (count: number, locale: Locale) =>
  new Intl.NumberFormat(locale, {
    notation: count >= 10_000 ? "compact" : "standard",
    maximumFractionDigits: 1,
  }).format(count);

// https://www.example.com/a/ → example.com/a
export const linkLabel = (href: string) =>
  href.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
