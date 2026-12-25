import { expect, test } from "@playwright/test";
import { alert, signIn } from "./helpers.js";
import { addAccount, db } from "./people.js";
import { button, item, more, shot } from "./security.js";

test.use({ viewport: { width: 1280, height: 900 } });
test.afterAll(() => db.$disconnect());

const theme = (page) => page.locator("html").getAttribute("data-theme");
const background = (page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor);
const LIGHT = "rgb(255, 255, 255)";
const DARK = "rgb(12, 16, 20)";
const link = (page, name) => page.getByRole("link", { name });

test("[005-AC24] sections with search on a computer, list then page on a phone", async ({
  page,
}, info) => {
  const me = await addAccount("shell");
  await signIn(page, me.username);
  await page.goto("/settings");
  const list = page.getByRole("navigation", { name: "Settings" });
  await expect(list.getByRole("link")).toHaveCount(13);
  await page.getByRole("searchbox").fill("backup");
  await expect(list.getByRole("link")).toHaveCount(1);
  await page.getByRole("searchbox").fill("zzz");
  await expect(page.getByText("Nothing found")).toBeVisible();
  await page.getByRole("searchbox").fill("");
  await link(page, "Appearance").click();
  await expect(page).toHaveURL("/settings/appearance");
  await expect(list).toBeVisible();
  await expect(page.getByRole("heading", { name: "Appearance" })).toBeVisible();
  await shot(page, info, "settings-1280");

  await page.setViewportSize({ width: 375, height: 800 });
  await expect(list).toBeHidden();
  await link(page, "Back").click();
  await expect(page).toHaveURL("/settings");
  await expect(list).toBeVisible();
  await shot(page, info, "settings-list-375");
  await page.goto("/settings/unknown");
  await expect(page.getByRole("radio")).toHaveCount(0);
});

test("[005-AC25] dates follow the chosen time zone and it stays", async ({
  page,
}) => {
  const me = await addAccount("zone");
  const post = await db.post.create({
    data: {
      authorId: me.id,
      caption: "midnight",
      state: "PUBLISHED",
      publishedAt: new Date("2026-03-10T22:30:00Z"),
    },
  });
  await signIn(page, me.username);
  await page.goto("/settings/language");
  const zone = page.getByLabel("Time zone");
  await expect(zone).toHaveValue("");
  for (const [name, date] of [
    ["Asia/Dushanbe", "March 11, 2026"],
    ["America/New_York", "March 10, 2026"],
  ]) {
    const saved = page.waitForResponse("**/api/settings");
    await zone.selectOption(name);
    expect((await saved).status()).toBe(200);
    await page.goto(`/p/${post.id}`);
    await expect(page.locator("article time").first()).toHaveText(date);
    await page.goto("/settings/language");
    await expect(zone).toHaveValue(name);
  }
});

test("[005-AC26] [005-AC49] language changes at once, an error brings the old one back", async ({
  page,
}) => {
  const me = await addAccount("tongue");
  await signIn(page, me.username);
  await page.goto("/settings/language");
  const saved = page.waitForResponse("**/api/settings");
  await page.getByRole("radio", { name: "Русский" }).check();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Настройки");
  expect((await saved).status()).toBe(200);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await page.route("**/api/settings", (route) => route.abort());
  await page.getByRole("radio", { name: "English" }).click();
  await expect(page.getByRole("radio", { name: "Русский" })).toBeChecked();
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
});

test("[005-AC27] theme changes at once and stays without a flash", async ({
  page,
  browser,
}, info) => {
  const me = await addAccount("theme");
  await signIn(page, me.username);
  await page.goto("/settings/appearance");
  expect(await background(page)).toBe(LIGHT);
  const saved = page.waitForResponse("**/api/settings");
  await page.getByRole("radio", { name: "Dark" }).check();
  await expect.poll(() => background(page)).toBe(DARK);
  await saved;
  await shot(page, info, "appearance-dark-1280");
  // Намуд дар худи HTML аст: саҳифа ҳеҷ гоҳ аввал сафед кашида намешавад.
  for (const path of ["/", "/settings", `/${me.username}`])
    expect(await (await page.request.get(path)).text()).toMatch(
      /<html[^>]*data-theme="dark"/,
    );
  await page.request.post("/api/auth/logout", { data: {} });
  await page.goto("/login");
  expect(await theme(page)).toBe("dark");

  const phone = await browser.newPage();
  await signIn(phone, me.username);
  expect(await (await phone.request.get("/")).text()).toMatch(
    /<html[^>]*data-theme="dark"/,
  );
  await phone.goto("/settings/appearance");
  const system = phone.waitForResponse("**/api/settings");
  await phone.getByRole("radio", { name: /^System/ }).check();
  await system;
  await phone.emulateMedia({ colorScheme: "light" });
  expect(await background(phone)).toBe(LIGHT);
  await phone.emulateMedia({ colorScheme: "dark" });
  expect(await background(phone)).toBe(DARK);
  await phone.close();
});

test("[005-AC27] the theme fades softly, and changes at once with reduced motion", async ({
  page,
}) => {
  await signIn(page, (await addAccount("fade")).username);
  await page.goto("/settings/appearance");
  const root = page.locator("html");
  // Дарозии ҳар аниматсияи ивази намуд.
  const times = () =>
    page.evaluate(() =>
      document
        .getAnimations()
        .filter((a) => a.effect.pseudoElement?.startsWith("::view-transition"))
        .map((a) => a.effect.getTiming().duration),
    );
  await page.evaluate(() => {
    const start = document.startViewTransition.bind(document);
    window.fades = 0;
    document.startViewTransition = (change) => {
      window.fades += 1;
      const fade = start(change);
      fade.ready.then(() => document.getAnimations().forEach((a) => a.pause()));
      return fade;
    };
  });
  await page.getByRole("radio", { name: "Dark" }).click();
  await expect.poll(times).toContain(400);
  await expect(root).toHaveClass(/theme-fade/);
  await page.evaluate(() =>
    document.getAnimations().forEach((a) => a.finish()),
  );
  await expect(root).not.toHaveClass(/theme-fade/);
  expect(await background(page)).toBe(DARK);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("radio", { name: "Light" }).click();
  await expect.poll(() => background(page)).toBe(LIGHT);
  expect(await page.evaluate(() => window.fades)).toBe(1);
});

test("[005-AC27] a late answer about the account does not undo the choice", async ({
  page,
}) => {
  await signIn(page, (await addAccount("late")).username);
  let answer;
  await page.route("**/api/auth/me", async (route) => {
    const response = await route.fetch();
    await new Promise((resolve) => (answer = resolve));
    await route.fulfill({ response }).catch(() => {});
  });
  await page.goto("/settings/appearance");
  await expect.poll(() => typeof answer).toBe("function");
  await page.getByRole("radio", { name: "Dark" }).click();
  await expect.poll(() => background(page)).toBe(DARK);
  answer();
  await page.waitForTimeout(500);
  await expect(page.getByRole("radio", { name: "Dark" })).toBeChecked();
  await page.getByRole("radio", { name: "Light" }).click();
  await expect.poll(() => background(page)).toBe(LIGHT);
});

test("[005-AC27] More switches light and dark", async ({ page }) => {
  const me = await addAccount("moon");
  await signIn(page, me.username);
  await page.goto("/");
  await more(page);
  await item(page, "Dark mode").click();
  await expect.poll(() => background(page)).toBe(DARK);
  await item(page, "Light mode").click();
  await expect.poll(() => background(page)).toBe(LIGHT);
});

test("[005-AC28] [005-AC49] privacy switch and unblocking, load error can be repeated", async ({
  page,
}, info) => {
  const me = await addAccount("private");
  const other = await addAccount("enemy");
  await db.restriction.create({
    data: { ownerId: me.id, targetId: other.id, blocked: true },
  });
  await signIn(page, me.username);
  await page.route("**/api/profiles/by-username/*", (route) => route.abort());
  await page.goto("/settings/privacy");
  await expect(alert(page)).toBeVisible({ timeout: 15_000 });
  await page.unroute("**/api/profiles/by-username/*");
  await button(page, "Try again").click();

  const toggle = page.getByRole("switch", { name: "Private account" });
  await toggle.click();
  await button(page.getByRole("dialog"), "Cancel").click();
  await expect(toggle).not.toBeChecked();
  await toggle.click();
  await button(page.getByRole("dialog"), "Switch to private").click();
  await expect(toggle).toBeChecked();
  await shot(page, info, "privacy-1280");
  await button(page, "Blocked accounts").click();
  const dialog = page.getByRole("dialog", { name: "Blocked accounts" });
  await expect(dialog.getByText(other.username).first()).toBeVisible();
  await button(dialog, "Unblock").click();
  await expect(dialog.getByText(other.username)).toHaveCount(0);
  expect(
    await db.restriction.count({ where: { ownerId: me.id, blocked: true } }),
  ).toBe(0);
});
