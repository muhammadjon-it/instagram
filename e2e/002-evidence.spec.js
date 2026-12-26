// Скриншоти ҳар AC-и намоён барои evidence. Танҳо бо EVIDENCE=папка иҷро мешавад:
// EVIDENCE=changes/002-app-shell-auth/evidence npx playwright test e2e/002-evidence.spec.js
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { expect, test } from "@playwright/test";
import { alert, codeFor, signIn, unique } from "./helpers.js";
import { WEB } from "./slot.js";

const { EVIDENCE } = process.env;
test.skip(!EVIDENCE, "танҳо барои evidence");
test.use({ viewport: { width: 1440, height: 900 } });
test.setTimeout(60_000);

const shot = (page, ...numbers) =>
  Promise.all(
    numbers.map((n) => page.screenshot({ path: `${EVIDENCE}/002-AC${n}.png` })),
  );
const box = (page, name) => page.getByLabel(name, { exact: true });
const button = (page, name) => page.getByRole("button", { name, exact: true });
const submit = (page) => page.locator("form button[type=submit]");
const nav = (page) => page.getByRole("navigation", { name: "Main menu" });

async function fill(page, changes = {}) {
  const username = unique("shot");
  const form = {
    Email: `${username}@example.test`,
    Password: "gulu-bulbul",
    Username: username,
    year: "2000",
    ...changes,
  };
  for (const name of ["Mobile number or email", "Password", "Username"])
    await box(page, name).fill(form[name]);
  await box(page, "Day").selectOption("1");
  await box(page, "Month").selectOption("1");
  await box(page, "Year").selectOption(form.year);
  return form;
}
async function logIn(page, name, secret) {
  await box(page, "Username, phone or email").fill(name);
  await box(page, "Password").fill(secret);
  await submit(page).click();
}

test("login page and its states", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL("/login");
  await shot(page, 1, 42);
  await box(page, "Username, phone or email").focus();
  await page.keyboard.press("Tab");
  await shot(page, 29);
  await logIn(page, "ali", "wrong-pass");
  await expect(alert(page)).toBeVisible();
  await shot(page, 11);
  const name = unique("blocked");
  for (let i = 0; i < 5; i += 1) {
    const answer = page.waitForResponse("**/api/auth/login");
    await logIn(page, name, "wrong-pass");
    await answer;
  }
  await expect(page.getByText(/Try again in/)).toBeVisible();
  await shot(page, 12);
  await page.reload();
  await page.route("**/api/auth/login", (route) => route.abort());
  await logIn(page, "ali", "sanjish-2026");
  await expect(alert(page)).toBeVisible();
  await shot(page, 26);
  await box(page, "Username, phone or email").fill("typed_text");
  await page
    .getByRole("combobox", { name: /Language|Язык|Забон/ })
    .selectOption("ru");
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await shot(page, 16);
});

test("first visit follows the browser language", async ({ browser }) => {
  const context = await browser.newContext({ locale: "ru-RU" });
  const page = await context.newPage();
  await page.goto("/login");
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await shot(page, 33);
  await context.close();
});

test("sign-up states", async ({ page }) => {
  await page.goto("/signup");
  await submit(page).click();
  await expect(page.getByText("Enter your email")).toBeVisible();
  await shot(page, 9);
  await fill(page, { Password: "123456" });
  await submit(page).click();
  await expect(page.getByText("too common")).toBeVisible();
  await shot(page, 30);
  await fill(page, { year: String(new Date().getFullYear() - 5) });
  await submit(page).click();
  await expect(page.getByText("at least 13")).toBeVisible();
  await shot(page, 31);
  await fill(page, { Username: "ali" });
  await submit(page).click();
  await expect(page.getByText("This username is taken")).toBeVisible();
  await shot(page, 8);
  const failing = unique("shot");
  await fill(page, {
    Email: `fail-${failing}@example.test`,
    Username: failing,
  });
  await submit(page).click();
  await expect(alert(page)).toContainText("not sent");
  await shot(page, 7);

  await page.reload();
  const { Email, Username } = await fill(page);
  let release;
  await page.route("**/api/auth/signup", async (route) => {
    await new Promise((resolve) => (release = resolve));
    await route.continue();
  });
  await submit(page).dblclick();
  await expect(submit(page)).toBeDisabled();
  await shot(page, 27);
  release();
  await expect(box(page, "Code")).toBeVisible();
  await shot(page, 2, 35);
  const right = await codeFor(Email);
  const wrong = right === "000000" ? "111111" : "000000";
  for (let i = 1; i <= 5; i += 1) {
    await box(page, "Code").fill(wrong);
    const answer = page.waitForResponse("**/signup/verify");
    await button(page, "Confirm").click();
    await answer;
    await expect(alert(page)).toBeVisible();
    if (i === 1) await shot(page, 4);
  }
  await expect(alert(page)).toContainText("No attempts left");
  await shot(page, 5);

  await page.unroute("**/api/auth/signup");
  await page.reload();
  await page
    .getByRole("combobox", { name: /Language|Язык|Забон/ })
    .selectOption("ru");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await shot(page, 36);
  await page
    .getByRole("combobox", { name: /Language|Язык|Забон/ })
    .selectOption("en");
  const next = await fill(page);
  await submit(page).click();
  await expect(box(page, "Code")).toBeVisible();
  await box(page, "Code").fill(await codeFor(next.Email));
  await button(page, "Confirm").click();
  await expect(page.getByText(`@${next.Username}`)).toBeVisible();
  expect(Username).not.toBe(next.Username);
  await shot(page, 3, 37);
});

test("session states", async ({ page, context }) => {
  await context.addCookies([{ name: "ig_lang", value: "ru", url: WEB }]);
  await page.goto("/reels");
  await expect(page).toHaveURL("/login");
  await shot(page, 14);
  await signIn(page, "ali");
  await page.goto("/");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "tg");
  await shot(page, 10, 17);
  await button(page, "Бештар").click();
  await page.getByRole("menuitem", { name: "Баромадан" }).click();
  await expect(page).toHaveURL("/login");
  await shot(page, 13);
});

test("menu, panels and states", async ({ page, context }) => {
  await signIn(page, "madina");
  await page.goto("/");
  await expect(nav(page)).toBeVisible();
  await shot(page, 18);
  await nav(page).hover();
  await expect
    .poll(async () => (await nav(page).boundingBox()).width)
    .toBe(238);
  await nav(page).getByRole("link", { name: "Reels" }).hover();
  await page.waitForTimeout(300);
  await shot(page, 38, 46);
  await nav(page).getByRole("link", { name: "Reels" }).click();
  await expect(page).toHaveURL(/\/reels/);
  await page.goto("/create/live");
  await expect(page.getByText("Not ready yet")).toBeVisible();
  await page.mouse.move(900, 500);
  await shot(page, 21, 34);
  await button(page, "Notifications").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await shot(page, 22);
  await page.keyboard.press("Escape");
  await button(page, "Create").click();
  await expect(page.getByRole("menuitem")).toHaveCount(4);
  await shot(page, 23);
  await page.keyboard.press("Escape");
  await button(page, "More").click();
  await expect(page.getByRole("menuitem", { name: "Log out" })).toBeVisible();
  await shot(page, 24);
  await page.keyboard.press("Escape");
  await context.setOffline(true);
  await expect(page.getByText("You are offline")).toBeVisible();
  await shot(page, 41);
  await context.setOffline(false);

  await page.route("**/api/auth/me", async (route) => {
    const response = await route.fetch();
    const json = await response.json();
    const unread = { messages: 3, notifications: 12 };
    await route.fulfill({ response, json: { ...json, unread } });
  });
  await page.goto("/");
  await expect(nav(page).getByText("unread: 3")).toBeAttached();
  await page.mouse.move(900, 500);
  await shot(page, 25);

  await page.setViewportSize({ width: 1000, height: 900 });
  await shot(page, 19);
  await page.setViewportSize({ width: 390, height: 844 });
  await shot(page, 20);
});

test("skeleton while the session is checked", async ({ page, context }) => {
  const api = createServer((req, res) => {
    setTimeout(() => {
      res.writeHead(401, { "content-type": "application/json" });
      res.end("{}");
    }, 4000);
  });
  await new Promise((resolve) => api.listen(4102, resolve));
  const web = spawn(process.execPath, ["client/server.mjs"], {
    env: { ...process.env, WEB_PORT: "3102", API_URL: "http://localhost:4102" },
  });
  const url = "http://localhost:3102";
  try {
    await expect
      .poll(
        () =>
          fetch(`${url}/login`).then(
            (r) => r.status,
            () => 0,
          ),
        {
          timeout: 15_000,
        },
      )
      .toBe(200);
    await context.addCookies([{ name: "ig_session", value: "any", url }]);
    await page.goto(url, { waitUntil: "commit" });
    await page.waitForTimeout(1500);
    await expect(page.locator("input[name=username]")).toHaveCount(0);
    await shot(page, 45);
  } finally {
    web.kill();
    api.close();
    api.closeAllConnections();
  }
});
