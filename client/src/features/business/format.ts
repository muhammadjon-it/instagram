import type { Messages } from "@/shared/i18n/messages";
import type { Locale } from "@/shared/i18n/locale";

// Афзоиш бо аломат: +3, −2, 0
export const formatChange = (count: number, locale: Locale) =>
  new Intl.NumberFormat(locale, { signDisplay: "exceptZero" }).format(count);

export const formatShare = (share: number, locale: Locale) =>
  new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(share);

export function formatWatch(ms: number, t: Messages) {
  const seconds = Math.round(ms / 1000);
  return t.business.time(
    Math.floor(seconds / 3600),
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  );
}
