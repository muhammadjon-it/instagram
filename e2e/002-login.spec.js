import { expect, test } from "@playwright/test";

const username = (page) => page.getByLabel("Username", { exact: true });
const password = (page) => page.getByLabel("Password", { exact: true });
// Next.js дар ҳар саҳифа role="alert"-и пинҳони худро дорад, он ба ҳисоб намеравад.
const alert = (page) => page.locator("p[role=alert]");
const submit = (page) => page.getByRole("button", { name: "Log in" });

async function fill(page, name, secret) {
  await username(page).fill(name);
  await password(page).fill(secret);
}

test("[002-AC1] guest sees the login page with all its parts", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page).toHaveURL("/login");
  await expect(username(page)).toBeVisible();
  await expect(password(page)).toBeVisible();
  await expect(submit(page)).toBeDisabled();
  await expect(page.getByRole("combobox", { name: "Language" })).toBeVisible();
  for (const name of ["Create account", "Forgot password?"]) {
    await page.goto("/login");
    await page.getByRole("link", { name }).click();
    await expect(page.getByText("Not ready yet")).toBeVisible();
    await page.getByRole("link", { name: "Back" }).click();
    await expect(page).toHaveURL("/login");
  }
});

test("[002-AC10] right password opens Home and stays after reload", async ({
  page,
}) => {
  await page.goto("/login");
  await fill(page, "ALI", "sanjish-2026");
  await password(page).press("Enter");
  await expect(page).toHaveURL("/");
  await expect(page.getByText("@ali")).toBeVisible();
  await page.reload();
  await expect(page.getByText("@ali")).toBeVisible();
});

test("[002-AC13] logout returns to the login page", async ({ page }) => {
  await page.goto("/login");
  await fill(page, "ali", "sanjish-2026");
  await submit(page).click();
  // Забони аккаунти ali тоҷикӣ аст.
  await page.getByRole("button", { name: "Баромадан" }).click();
  await expect(page).toHaveURL("/login");
  await page.goto("/");
  await expect(page).toHaveURL("/login");
});

test("[002-AC11] wrong name and wrong password look the same", async ({
  page,
}) => {
  for (const name of ["ali", "nobody_here"]) {
    await page.goto("/login");
    await fill(page, name, "wrong-one");
    await submit(page).click();
    await expect(alert(page)).toHaveText("Wrong username or password");
    await expect(username(page)).toHaveValue(name);
  }
});

test("[002-AC12] the fifth wrong try blocks this name and shows the time", async ({
  page,
}) => {
  await page.goto("/login");
  for (let i = 0; i < 5; i += 1) {
    await fill(page, "vali", `wrong-${i}`);
    await submit(page).click();
    await expect(submit(page)).toHaveAttribute("aria-busy", "false");
    await expect(alert(page)).toBeVisible();
  }
  await expect(page.getByText(/Try again in (1:00|0:5\d)/)).toBeVisible();
  await expect(submit(page)).toBeDisabled();
  await username(page).fill("madina");
  await expect(submit(page)).toBeEnabled();
});

test("[002-AC26] lost connection keeps the form and offers a retry", async ({
  page,
}) => {
  await page.goto("/login");
  await page.route("**/api/auth/login", (route) => route.abort());
  await fill(page, "ali", "sanjish-2026");
  await submit(page).click();
  await expect(alert(page)).toContainText("Couldn't connect");
  await expect(password(page)).toHaveValue("sanjish-2026");
  await page.unroute("**/api/auth/login");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("@ali")).toBeVisible();
});

test("[002-AC16] language switch keeps typed text", async ({ page }) => {
  await page.goto("/login");
  await fill(page, "ali", "half");
  await page.getByRole("combobox").selectOption("tg");
  await expect(page.getByRole("button", { name: "Ворид шудан" })).toBeVisible();
  await expect(page.getByLabel("Номи корбар")).toHaveValue("ali");
  await expect(page.getByLabel("Парол", { exact: true })).toHaveValue("half");
});

test("[002-AC29] keyboard order, visible focus and show password", async ({
  page,
}) => {
  await page.goto("/login");
  await username(page).focus();
  await page.keyboard.type("ali");
  await page.keyboard.press("Tab");
  await expect(password(page)).toBeFocused();
  await page.keyboard.type("secret");
  await page.keyboard.press("Tab");
  const eye = page.getByRole("button", { name: "Show password" });
  await expect(eye).toBeFocused();
  expect(await eye.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe(
    "solid",
  );
  await page.keyboard.press("Enter");
  await expect(password(page)).toHaveAttribute("type", "text");
});

for (const width of [360, 1440])
  test(`[002-AC28] login fits ${width} pixels in three languages`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/login");
    for (const locale of ["tg", "ru", "en"]) {
      await page.getByRole("combobox").selectOption(locale);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      expect(overflow, locale).toBeLessThanOrEqual(0);
      await page.screenshot({ path: info.outputPath(`${locale}.png`) });
    }
  });
