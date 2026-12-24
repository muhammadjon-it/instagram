export const themes = ["LIGHT", "DARK", "SYSTEM"] as const;
export type Theme = (typeof themes)[number];

// Cookie-ро сервери API менависад (HttpOnly), Next.js онро пеш аз кашидани саҳифа мехонад.
export const THEME_COOKIE = "ig_theme";

export const pickTheme = (saved?: string | null): Theme =>
  themes.find((theme) => theme === saved) ?? "LIGHT";

// Фавран, бе навсозии саҳифа.
export const showTheme = (theme: Theme) => {
  document.documentElement.dataset.theme = theme.toLowerCase();
};
