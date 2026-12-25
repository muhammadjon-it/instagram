export const themes = ["LIGHT", "DARK", "SYSTEM"] as const;
export type Theme = (typeof themes)[number];

// Cookie-ро сервери API менависад (HttpOnly), Next.js онро пеш аз кашидани саҳифа мехонад.
export const THEME_COOKIE = "ig_theme";

export const pickTheme = (saved?: string | null): Theme =>
  themes.find((theme) => theme === saved) ?? "LIGHT";

// Бе навсозии саҳифа. Браузер намуди кӯҳнаро оҳиста ба нав мегузаронад (globals.css, theme-fade).
// Ин танҳо барои намуд аст: браузери кӯҳна ё «камтар ҳаракат» онро фавран иваз мекунад.
export function showTheme(theme: Theme) {
  const root = document.documentElement;
  const change = () => {
    root.dataset.theme = theme.toLowerCase();
  };
  if (
    !document.startViewTransition ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return change();
  root.classList.add("theme-fade");
  const fade = document.startViewTransition(change);
  // Гузариши қатъшуда хато нест: намуд ба ҳар ҳол иваз мешавад.
  fade.ready.catch(() => {});
  fade.finished.finally(() => root.classList.remove("theme-fade"));
}
