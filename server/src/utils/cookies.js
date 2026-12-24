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

export const sessionCookie = (token, { secure }) =>
  cookie("ig_session", token, SESSION_DAYS * 24 * 60 * 60, secure);
