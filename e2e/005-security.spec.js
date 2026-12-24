import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { alert, codeFor, PASSWORD, signIn } from "./helpers.js";
import { qrMatrix } from "../client/src/features/profile/qr.ts";
import { addAccount, db } from "./people.js";
import {
  appCode,
  button,
  enableEmail,
  field,
  inside,
  logIn,
  shot,
} from "./security.js";

test.use({ viewport: { width: 1280, height: 900 } });
test.afterAll(() => db.$disconnect());

const confirm = async (page, action) => {
  await field(page, "Current password").fill(PASSWORD);
  await button(page, action).click();
};
const open = async (page, me, section) => {
  await signIn(page, me.username);
  await page.goto(`/settings/${section}`);
};
const codes = (page) =>
  page.getByRole("list", { name: "Backup codes" }).getByRole("listitem");

test("[005-AC7] [005-AC9] change the password and stay signed in", async ({
  page,
}, info) => {
  const me = await addAccount("change");
  await open(page, me, "password");
  await field(page, "Current password").fill("wrong-one");
  await field(page, "New password").fill("sadbarg-2027");
  await button(page, "Change password").click();
  await expect(page.getByText("The password is wrong")).toBeVisible();
  await expect(field(page, "New password")).toHaveValue("sadbarg-2027");
  await field(page, "Current password").fill(PASSWORD);
  await field(page, "New password").fill("12345");
  await button(page, "Change password").click();
  await expect(page.getByText("Use at least 6 characters")).toBeVisible();
  await shot(page, info, "password-1280");
  await field(page, "New password").fill("sadbarg-2027");
  await button(page, "Change password").click();
  await expect(page.getByText("Password changed")).toBeVisible();
  await page.reload();
  await expect(field(page, "Current password")).toBeVisible();
});

test("[005-AC8] with «all devices» every device is signed out", async ({
  page,
  browser,
}) => {
  const me = await addAccount("all");
  const phone = await browser.newPage();
  await signIn(phone, me.username);
  await open(page, me, "password");
  await field(page, "Current password").fill(PASSWORD);
  await field(page, "New password").fill("sadbarg-2027");
  await page.getByRole("switch", { name: "Log out of all devices" }).click();
  await button(page, "Change password").click();
  await expect(page).toHaveURL("/login");
  await expect(page.getByText("Your password is changed.")).toBeVisible();
  expect((await phone.request.get("/api/auth/me")).status()).toBe(401);
  await phone.close();
  await logIn(page, me.username, "sadbarg-2027");
  await inside(page, me);
});

test("[005-AC9] five wrong passwords block the question in Settings", async ({
  page,
}) => {
  const me = await addAccount("guess");
  await open(page, me, "data");
  for (let i = 0; i < 5; i += 1) {
    await field(page, "Current password").fill(`wrong-${i}`);
    const answer = page.waitForResponse("**/api/settings/export");
    await button(page, "Prepare the archive").click();
    await answer;
  }
  await expect(page.getByText(/Try again in \d:\d\d/)).toBeVisible();
  await field(page, "Current password").fill(PASSWORD);
  await expect(button(page, "Prepare the archive")).toBeDisabled();
});

test("[005-AC10] [005-AC12] [005-AC13] email 2FA with eight codes to copy and save", async ({
  page,
  context,
}, info) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const me = await addAccount("mail");
  await open(page, me, "two-factor");
  const start = async () => {
    await page.getByRole("radio", { name: /^Email/ }).check();
    await button(page, "Turn on").click();
    await confirm(page, "Continue");
    await expect(field(page, "Code")).toBeVisible();
  };
  await start();
  await button(page, "Cancel").click();
  await page.reload();
  await expect(button(page, "Turn on")).toBeVisible();
  // Рамзи нав баъди 60 сония: вақти рамзи пешинаро дар база ба қафо мебарем.
  await db.emailChallenge.updateMany({
    where: { email: me.email },
    data: { createdAt: new Date(Date.now() - 61_000) },
  });
  await start();
  await field(page, "Code").fill(await codeFor(me.email));
  await button(page, "Confirm").click();
  await expect(codes(page)).toHaveCount(8);
  await shot(page, info, "backup-codes-1280");
  const shown = await codes(page).allTextContents();
  expect(new Set(shown).size).toBe(8);
  for (const code of shown) expect(code).toMatch(/^\d{8}$/);
  await button(page, "Copy").click();
  await expect(page.getByText("Codes copied")).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied.split(/\r?\n/)).toEqual(shown);
  const file = page.waitForEvent("download");
  await button(page, "Download file").click();
  const text = await readFile(await (await file).path(), "utf8");
  for (const code of shown) expect(text).toContain(code);
  await button(page, "Done").click();
  await expect(page.getByText("2FA is on: Email")).toBeVisible();
  await expect(page.getByText("Backup codes left: 8")).toBeVisible();
  await page.reload();
  await expect(page.getByText("2FA is on: Email")).toBeVisible();
  await expect(codes(page)).toHaveCount(0);
});

test("[005-AC11] [005-AC19] Authenticator with a QR code and a key", async ({
  page,
}, info) => {
  const me = await addAccount("app");
  await open(page, me, "two-factor");
  await page.getByRole("radio", { name: /^Authenticator/ }).check();
  await button(page, "Turn on").click();
  await confirm(page, "Continue");
  await expect(
    page.getByRole("img", { name: "QR code for Authenticator" }),
  ).toBeVisible();
  await shot(page, info, "authenticator-1280");
  const secret = (await page.locator("p.font-mono").innerText()).replace(
    /\s/g,
    "",
  );
  // QR ҳамон калидро дорад, ки бо матн навишта шудааст.
  const cells = qrMatrix(
    `otpauth://totp/Instagram:${me.username}?secret=${secret}&issuer=Instagram`,
  ).flatMap((row, y) =>
    row.map((dark, x) => (dark ? `M${x + 4} ${y + 4}h1v1h-1z` : "")),
  );
  await expect(
    page
      .getByRole("img", { name: "QR code for Authenticator" })
      .locator("path"),
  ).toHaveAttribute("d", cells.join(""));
  await field(page, "Code").fill(appCode(secret));
  await button(page, "Confirm").click();
  await expect(codes(page)).toHaveCount(8);
  await page.request.post("/api/auth/logout", { data: {} });
  await page.goto("/login");
  await logIn(page, me.username);
  await expect(page.getByText("from your authenticator app")).toBeVisible();
  await field(page, "Code").fill(appCode(secret, 1));
  await page.keyboard.press("Enter");
  await inside(page, me);
});

test("[005-AC14] [005-AC15] [005-AC16] new codes, another method, turning off", async ({
  page,
}, info) => {
  const me = await addAccount("switch");
  const old = await enableEmail(page, me);
  await page.goto("/login");
  await logIn(page, me.username);
  await button(page, "Use a backup code").click();
  await field(page, "Backup code").fill(old[0]);
  await button(page, "Log in").click();
  await inside(page, me);
  await page.goto("/settings/two-factor");
  await expect(page.getByText("Backup codes left: 7")).toBeVisible();
  await shot(page, info, "two-factor-1280");
  await button(page, "New backup codes").click();
  await confirm(page, "New backup codes");
  await expect(codes(page)).toHaveCount(8);
  expect(await codes(page).allTextContents()).not.toContain(old[1]);
  await button(page, "Done").click();

  await button(page, "Switch to Authenticator").click();
  await confirm(page, "Continue");
  const secret = (await page.locator("p.font-mono").innerText()).replace(
    /\s/g,
    "",
  );
  await button(page, "Cancel").click();
  await expect(page.getByText("2FA is on: Email")).toBeVisible();
  await button(page, "Switch to Authenticator").click();
  await confirm(page, "Continue");
  const fresh = (await page.locator("p.font-mono").innerText()).replace(
    /\s/g,
    "",
  );
  expect(fresh).not.toBe(secret);
  await field(page, "Code").fill(appCode(fresh));
  await button(page, "Confirm").click();
  await button(page, "Done").click();
  await expect(page.getByText("2FA is on: Authenticator")).toBeVisible();

  await button(page, "Turn off").click();
  await confirm(page, "Turn off");
  await expect(page.getByText("2FA is off")).toBeVisible();
  await expect(button(page, "Turn on")).toBeVisible();
  await page.request.post("/api/auth/logout", { data: {} });
  await page.goto("/login");
  await logIn(page, me.username);
  await inside(page, me);
});

test("[005-AC29] [005-AC30] [005-AC49] Login Activity ends one device", async ({
  page,
  browser,
}, info) => {
  const me = await addAccount("devices");
  const phone = await browser.newPage({
    userAgent:
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36",
  });
  await signIn(phone, me.username);
  await phone.goto("/reels");
  await open(page, me, "sessions");
  const rows = page.getByRole("main").getByRole("listitem");
  const android = rows.filter({ hasText: "Android" });
  await expect(android).toContainText("Chrome · Android");
  await expect(android).toContainText("Logged in:");
  await expect(android).toContainText("Last active:");
  await expect(rows.filter({ hasText: "This device" })).toHaveCount(1);
  await shot(page, info, "sessions-1280");
  await android.getByRole("button").click();
  await page.route("**/api/security/sessions/*", (route) => route.abort());
  await button(page.getByRole("dialog"), "Log out").click();
  await expect(page.getByText(/Couldn't connect/)).toBeVisible();
  await page.unroute("**/api/security/sessions/*");
  await button(page.getByRole("dialog"), "Log out").click();
  await expect(android).toHaveCount(0);
  await expect(
    page.getByText("Your account is not open on other devices"),
  ).toBeVisible();
  await phone.goto("/reels");
  await expect(phone).toHaveURL("/login");
  await phone.close();
  await page.reload();
  await expect(page.getByText("This device")).toBeVisible();
});
