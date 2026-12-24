import crypto from "node:crypto";

// Рамзи Authenticator бо стандарти RFC 6238: HMAC-SHA1, 6 рақам, 30 сония.
const STEP_MS = 30_000;
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function toBase32(bytes) {
  let bits = "";
  for (const byte of bytes) bits += byte.toString(2).padStart(8, "0");
  return bits
    .match(/.{1,5}/g)
    .map((part) => ALPHABET[parseInt(part.padEnd(5, "0"), 2)])
    .join("");
}

export const stepAt = (date) => Math.floor(date.getTime() / STEP_MS);

export function totp(secret, step, digits = 6) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac = crypto.createHmac("sha1", secret).update(counter).digest();
  const offset = mac.at(-1) & 15;
  const number = mac.readUInt32BE(offset) & 0x7fffffff;
  return String(number % 10 ** digits).padStart(digits, "0");
}

// Қадами рамзи дуруст ё null. ±1 қадам: соати телефон метавонад каме фарқ кунад.
export function matchTotp(secret, code, date) {
  if (typeof code !== "string" || !/^\d{6}$/.test(code)) return null;
  const now = stepAt(date);
  let found = null;
  for (const step of [now - 1, now, now + 1])
    if (
      crypto.timingSafeEqual(Buffer.from(totp(secret, step)), Buffer.from(code))
    )
      found = step;
  return found;
}

export const newSecret = () => crypto.randomBytes(16);

export const totpUri = (secret, username) =>
  `otpauth://totp/Instagram:${username}?secret=${toBase32(secret)}&issuer=Instagram`;
