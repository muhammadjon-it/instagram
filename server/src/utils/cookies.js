import { SESSION_DAYS } from "../services/sessions.js";

export function readCookie(headers, name) {
  for (const part of (headers.cookie ?? "").split(";")) {
    const [key, ...value] = part.split("=");
    if (key.trim() === name) return value.join("=").trim() || null;
  }
  return null;
}

// value: null cookie-ро нест мекунад.
function cookie(name, value, maxAge, secure) {
  return `${name}=${value ?? ""}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${value ? maxAge : 0}${secure ? "; Secure" : ""}`;
}

// Формаи нотамоми сабти ном: як шабонарӯз.
export const signupCookie = (token, { secure }) =>
  cookie("ig_signup", token, 24 * 60 * 60, secure);

// Чипта барои як амал (ADR-0034): 10 дақиқа.
export const ticketCookie = (token, { secure }) =>
  cookie("ig_ticket", token, 10 * 60, secure);

// Рамзи барқарорсозии парол.
export const recoveryCookie = (token, { secure }) =>
  cookie("ig_recovery", token, 24 * 60 * 60, secure);

// Намуди экран: сервер онро пеш аз кашидани саҳифа мехонад.
export const themeCookie = (theme, { secure }) =>
  cookie("ig_theme", theme, SESSION_DAYS * 24 * 60 * 60, secure);

// Ҳисобҳои дигари ҳамин браузер: { id, username, token }. Танҳо токен ҳуқуқ медиҳад,
// id ва ном барои нишон додани ҳисоби баромада лозиманд.
export const readAccounts = (headers) =>
  (readCookie(headers, "ig_accounts") ?? "")
    .split("~")
    .map((part) => part.split(":"))
    .filter((part) => part.length === 3 && part.every(Boolean))
    .map(([id, username, token]) => ({ id, username, token }));
export const accountsCookie = (list, { secure }) =>
  cookie(
    "ig_accounts",
    list.map((a) => `${a.id}:${a.username}:${a.token}`).join("~"),
    SESSION_DAYS * 24 * 60 * 60,
    secure,
  );

export const sessionCookie = (token, { secure }) =>
  cookie("ig_session", token, SESSION_DAYS * 24 * 60 * 60, secure);
