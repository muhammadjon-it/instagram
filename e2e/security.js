// Ёвари тестҳои 005: рамзи Authenticator ва фаъол кардани 2FA бе саҳифа.
import { expect } from "@playwright/test";
import { stepAt, totp } from "../server/src/services/totp.js";
import { codeFor, PASSWORD, signIn } from "./helpers.js";

// Скриншотҳо барои evidence танҳо бо EVIDENCE=папка нав мешаванд.
export const shot = (page, info, name) =>
  page.screenshot({
    path: process.env.EVIDENCE
      ? `${process.env.EVIDENCE}/${name}.png`
      : info.outputPath(`${name}.png`),
  });
export const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
export const field = (scope, name) => scope.getByLabel(name, { exact: true });
export const more = (page) => button(page, "More").click();
export const item = (page, name) =>
  page.getByRole("menuitem", { name, exact: true });

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
function fromBase32(text) {
  const bits = [...text]
    .map((letter) => ALPHABET.indexOf(letter).toString(2).padStart(5, "0"))
    .join("");
  return Buffer.from(bits.match(/.{8}/g).map((byte) => parseInt(byte, 2)));
}
// shift: рамзи 30 сонияи баъдӣ. Як рамз ду бор қабул намешавад.
export const appCode = (secret, shift = 0) =>
  totp(fromBase32(secret), stepAt(new Date()) + shift);

export async function post(page, path, data = {}) {
  const res = await page.request.post(`/api${path}`, { data });
  if (!res.ok()) throw new Error(`${path}: ${await res.text()}`);
  return res.json();
}

// 2FA бо Email фаъол мешавад, рамзҳои эҳтиётӣ бармегарданд. Баъд сессия баста мешавад.
export async function enableEmail(page, account) {
  await signIn(page, account.username);
  await post(page, "/security/two-factor", {
    password: PASSWORD,
    method: "EMAIL",
  });
  const { backupCodes } = await post(page, "/security/two-factor/confirm", {
    code: await codeFor(account.email),
  });
  await post(page, "/auth/logout");
  return backupCodes;
}

export async function logIn(page, username, password = PASSWORD) {
  await field(page, "Username, phone or email").fill(username);
  await field(page, "Password").fill(password);
  await button(page, "Log in").click();
}
export const inside = (page, { username }) =>
  expect(page.locator(`nav a[href="/${username}"]`).first()).toBeVisible();
