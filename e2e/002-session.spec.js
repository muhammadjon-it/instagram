import { expect, test } from "@playwright/test";
import { signIn } from "./helpers.js";

test("[002-AC14] no session opens login instead of any inside page", async ({
  page,
}) => {
  for (const path of ["/", "/explore", "/reels", "/direct", "/ali"]) {
    await page.goto(path);
    await expect(page).toHaveURL("/login");
  }
});

test("[002-AC45] skeleton first, a signed-in user never sees login", async ({
  page,
}) => {
  await signIn(page, "madina");
  const seen = [];
  page.on("request", (request) => {
    if (request.isNavigationRequest())
      seen.push(new URL(request.url()).pathname);
  });
  const html = await (await page.request.get("/login")).text();
  expect(html).toContain("animate-pulse");
  expect(html).not.toContain('name="password"');
  await page.goto("/login");
  await expect(page).toHaveURL("/");
  await expect(page.getByText("@madina").first()).toBeVisible();
  expect(await (await page.request.get("/")).text()).toContain("animate-pulse");
  expect(seen[0]).toBe("/login");
});

test("[002-AC13] after logout the Back button does not show the inside", async ({
  page,
}) => {
  await signIn(page, "madina");
  await page.goto("/reels");
  await page.getByRole("link", { name: "Home" }).first().click();
  await expect(page.getByText("@madina")).toBeVisible();
  await page.getByRole("button", { name: "More" }).first().click();
  await page.getByRole("menuitem", { name: "Log out" }).click();
  await expect(page).toHaveURL("/login");
  await page.goBack().catch(() => {});
  await expect(page).toHaveURL("/login");
  await expect(page.getByText("@madina")).toHaveCount(0);
  expect((await page.request.get("/api/auth/me")).status()).toBe(401);
});

test("[002-AC14] session ended elsewhere leads to login on the next step", async ({
  page,
  context,
}) => {
  await signIn(page, "madina");
  // Браузер баъди кушодани саҳифа сессия ва лентаро худаш мепурсад, онҳоро интизор мешавем.
  await page.goto("/?variant=following", { waitUntil: "networkidle" });
  await context.clearCookies({ name: "ig_session" });
  await page.getByRole("link", { name: "Reels" }).first().click();
  await expect(page).toHaveURL("/login");
});

test("[002-AC17] account language wins over the one chosen at login", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByRole("combobox").selectOption("tg");
  await signIn(page, "vali");
  await page.goto("/?variant=following");
  await expect(page.getByText("Публикаций пока нет")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await page.reload();
  await expect(page.getByText("Публикаций пока нет")).toBeVisible();
});

test("[002-AC32] session cookie outlives the browser", async ({
  page,
  context,
}) => {
  await signIn(page, "madina");
  await page.goto("/?variant=following");
  await expect(page.getByText("@madina").first()).toBeVisible();
  const cookie = (await context.cookies()).find((c) => c.name === "ig_session");
  expect(cookie.httpOnly).toBe(true);
  const days = (cookie.expires - Date.now() / 1000) / 86400;
  expect(days).toBeGreaterThan(360);
});
