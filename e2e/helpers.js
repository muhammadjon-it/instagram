import { readdir, readFile } from "node:fs/promises";
import { expect } from "@playwright/test";

import { OUTBOX } from "./slot.js";

export const PASSWORD = "sanjish-2026";
let count = 0;

export const unique = (prefix = "user") =>
  `${prefix}_${Date.now().toString(36)}${count++}`;

export async function mailsTo(email) {
  const files = await readdir(OUTBOX).catch(() => []);
  const mails = await Promise.all(
    files
      .sort()
      .map(async (file) => JSON.parse(await readFile(`${OUTBOX}/${file}`))),
  );
  return mails.filter((mail) => mail.to === email);
}

export const codeFor = async (email) =>
  (await mailsTo(email)).at(-1).text.match(/\d{6}/)[0];

// Вуруд бе форма: барои санҷишҳое, ки худи вурудро намесанҷанд.
export async function signIn(page, username) {
  const res = await page.request.post("/api/auth/login", {
    data: { username, password: PASSWORD },
  });
  expect(res.status()).toBe(200);
}

// Next.js дар ҳар саҳифа role="alert"-и пинҳони худро дорад, он ба ҳисоб намеравад.
export const alert = (page) => page.locator("p[role=alert]");
