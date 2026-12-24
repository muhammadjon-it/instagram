import crypto from "node:crypto";
import { promisify } from "node:util";

if (typeof crypto.argon2 !== "function")
  throw new Error("Node.js 24.7 ё навтар лозим аст: дар ин нусха Argon2 нест");

const argon2 = promisify(crypto.argon2);
const COST = { memory: 19456, passes: 2, parallelism: 1 };
const PHC =
  /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/;

// Ҳарфи «ӣ» дар клавиатураҳои гуногун як ё ду аломат аст. NFC онҳоро як хел мекунад.
const derive = (password, nonce, tagLength, cost) =>
  argon2("argon2id", {
    message: password.normalize("NFC"),
    nonce,
    tagLength,
    ...cost,
  });
const base64 = (bytes) => bytes.toString("base64").replaceAll("=", "");

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = await derive(password, salt, 32, COST);
  const { memory, passes, parallelism } = COST;
  return `$argon2id$v=19$m=${memory},t=${passes},p=${parallelism}$${base64(salt)}$${base64(hash)}`;
}

export async function verifyPassword(password, stored) {
  const match = PHC.exec(stored ?? "");
  if (!match) return false;
  const [memory, passes, parallelism] = match.slice(1, 4).map(Number);
  const [salt, expected] = match
    .slice(4)
    .map((part) => Buffer.from(part, "base64"));
  const actual = await derive(password, salt, expected.length, {
    memory,
    passes,
    parallelism,
  });
  return crypto.timingSafeEqual(actual, expected);
}
