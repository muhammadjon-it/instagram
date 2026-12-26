import { COMMON_PASSWORDS } from "./commonPasswords.js";

const MIN_AGE = 13;
export const LANGUAGES = ["tg", "ru", "en"];
const USERNAME_CHARS = /^[A-Za-z0-9_.]+$/;
// Нуқта на дар аввал, на дар охир ва на ду бор паси ҳам.
const USERNAME = /^[A-Za-z0-9_]+(\.[A-Za-z0-9_]+)*$/;
const LABEL = "[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?";
const EMAIL = new RegExp(
  `^[A-Za-z0-9.!#$%&'*+/=?^_\`{|}~-]+@${LABEL}(\\.${LABEL})+$`,
);
const CONTROL = /\p{Cc}/u;

// Суроғаи профил /<username> аст, пас номи саҳифаҳо ба корбар дода намешавад.
const RESERVED = new Set(
  "about accounts admin api archive audio business calls create direct explore groups health help highlights home insights live login logout messages more notifications p password places posts privacy profile reels saved search settings signup stories support tags terms ws _next".split(
    " ",
  ),
);

const isEmpty = (value) =>
  value === undefined ||
  value === null ||
  (typeof value === "string" && !value.trim());

export function emailError(email) {
  if (isEmpty(email)) return "REQUIRED";
  if (typeof email !== "string") return "INVALID";
  if (email.trim().length > 254) return "TOO_LONG";
  return EMAIL.test(email.trim()) ? null : "INVALID";
}

// Танҳо рақами Тоҷикистон: +992 ва 9 рақам. Фосила, қавс ва тире мумкин аст.
const PHONE = /^(?:\+?992)?(\d{9})$/;
const digitsOf = (phone) => PHONE.exec(phone.replace(/[\s()-]/g, ""))?.[1];
// Рақам дар намуди ягона ё null.
export const phoneOf = (text) => {
  const digits = digitsOf(text);
  return digits ? `+992${digits}` : null;
};
function phoneError(phone) {
  if (isEmpty(phone)) return "REQUIRED";
  return typeof phone === "string" && digitsOf(phone) ? null : "INVALID";
}

function usernameError(username) {
  if (isEmpty(username)) return "REQUIRED";
  if (typeof username !== "string") return "INVALID";
  const name = username.trim();
  if (name.length > 30) return "TOO_LONG";
  if (!USERNAME_CHARS.test(name)) return "INVALID";
  if (!USERNAME.test(name)) return "DOTS";
  return RESERVED.has(name.toLowerCase()) ? "TAKEN" : null;
}

export function passwordError(password, username) {
  if (password === undefined || password === null || password === "")
    return "REQUIRED";
  if (typeof password !== "string") return "INVALID";
  if (password.length < 6) return "TOO_SHORT";
  if (password.length > 128) return "TOO_LONG";
  const lower = password.toLowerCase();
  if (typeof username === "string" && lower === username.trim().toLowerCase())
    return "SAME_AS_USERNAME";
  return COMMON_PASSWORDS.has(lower) ? "COMMON" : null;
}

function birthDateError(value, now) {
  if (isEmpty(value)) return "REQUIRED";
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return "INVALID";
  const date = new Date(`${value}T00:00:00Z`);
  // 2001-02-29 вуҷуд надорад: JavaScript онро ба 1 март мегардонад.
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value)
    return "INVALID";
  if (value < "1900-01-01" || date > now) return "INVALID";
  const limit = new Date(now);
  limit.setUTCFullYear(limit.getUTCFullYear() - MIN_AGE);
  return date > limit ? "TOO_YOUNG" : null;
}

function displayNameError(value) {
  if (isEmpty(value)) return null;
  if (typeof value !== "string") return "INVALID";
  if (value.trim().length > 64) return "TOO_LONG";
  return CONTROL.test(value) || !value.isWellFormed() ? "INVALID" : null;
}

// Формаи сабти номро месанҷад: { value } ё { fieldErrors } бо рамзи ҳар майдон.
export function checkSignup(input, now = new Date()) {
  const { email, password, username, birthDate, displayName } = input;
  const language = input.language ?? "tg";
  const channel = input.channel ?? "EMAIL";
  const sms = channel === "SMS";
  const errors = {
    channel: sms || channel === "EMAIL" ? null : "INVALID",
    phone: sms ? phoneError(input.phone) : null,
    // Бо SMS почта лозим нест.
    email: sms ? null : emailError(email),
    password: passwordError(password, username),
    username: usernameError(username),
    birthDate: birthDateError(birthDate, now),
    displayName: displayNameError(displayName),
    language: LANGUAGES.includes(language) ? null : "INVALID",
  };
  const failed = Object.entries(errors).filter(([, code]) => code);
  if (failed.length)
    return {
      fieldErrors: Object.fromEntries(
        failed.map(([field, code]) => [field, { code }]),
      ),
    };
  return {
    value: {
      password,
      username: username.trim().toLowerCase(),
      birthDate,
      displayName: displayName?.trim() || null,
      language,
      ...(sms
        ? { channel, phone: phoneOf(input.phone) }
        : { email: email.trim().toLowerCase() }),
    },
  };
}
