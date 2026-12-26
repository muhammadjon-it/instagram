import { expect, test } from "@playwright/test";
import { makeImage } from "../server/tests/helpers/env.js";
import { signIn } from "./helpers.js";
import { addAccount, db } from "./people.js";
import { addStory, HOUR } from "./stories.js";

// Скролбарҳои воқеӣ лозиманд, Playwright онҳоро пинҳон мекунад.
test.use({
  viewport: { width: 1440, height: 900 },
  launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] },
});
test.afterAll(() => db.$disconnect());

const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
const box = (locator) => locator.boundingBox();

test("[003-AC2] the dark layer over the photo is exactly the photo", async ({
  page,
}) => {
  const me = await addAccount("round");
  await signIn(page, me.username);
  await page.goto("/accounts/edit");
  const chooser = page.waitForEvent("filechooser");
  await button(page, "New photo").click();
  await page.getByRole("menuitem", { name: "New photo" }).click();
  await (
    await chooser
  ).setFiles({
    name: "me.jpg",
    mimeType: "image/jpeg",
    buffer: await makeImage(400, 600),
  });
  await expect(page.getByText("Profile photo updated")).toBeVisible();
  await page.goto(`/${me.username}`);
  const photo = button(page, "Change photo");
  await expect(photo.locator("img")).toBeVisible();
  const { width, height } = await box(photo);
  expect([width, height]).toEqual([150, 150]);
  const layer = photo.locator("span").last();
  expect(await box(layer)).toEqual(await box(photo.locator("img")));
});

test("[003-AC1] the settings menu: size, Esc, a click outside, only working rows", async ({
  page,
}) => {
  const me = await addAccount("gear");
  await signIn(page, me.username);
  // Дар телефон ба ҷойи он «≡»-и сари саҳифа аст (002-shell).
  for (const width of [1440, 768]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(`/${me.username}`);
    const menu = page.getByRole("menu");
    await button(page, "Options").click();
    await expect(menu.getByRole("menuitem")).toHaveText([
      "QR code",
      "Notifications",
      "Settings and privacy",
      "Share profile",
      "Log out",
    ]);
    // Аниматсия нест, вале ҷойи меню баъди кушодан ҳисоб мешавад.
    await expect.poll(async () => (await box(menu)).width).toBe(266);
    const { x } = await box(menu);
    expect(x).toBeGreaterThanOrEqual(0);
    expect(x + 266).toBeLessThanOrEqual(width);
    expect((await box(menu.getByRole("menuitem").first())).height).toBe(50);
    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);
    await button(page, "Options").click();
    await page.mouse.click(width - 5, 700);
    await expect(menu).toHaveCount(0);
  }
  await button(page, "Options").click();
  await page.getByRole("menuitem", { name: "Settings and privacy" }).click();
  await expect(page).toHaveURL("/settings");
});

test("[005-AC24] the profile form is a settings page, on a phone the list is another page", async ({
  page,
}) => {
  const me = await addAccount("form");
  await signIn(page, me.username);
  await page.goto("/accounts/edit");
  const list = page.getByRole("navigation", { name: "Settings" });
  await expect(
    list.getByRole("link", { name: /^Edit profile/ }),
  ).toHaveAttribute("aria-current", "page");
  expect((await box(page.locator("main form"))).width).toBe(610);
  await page.goto("/settings/edit-profile");
  await expect(page).toHaveURL("/accounts/edit");

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(list).toBeHidden();
  await page.getByRole("link", { name: "Back" }).click();
  await expect(page).toHaveURL("/settings");
  await expect(list).toBeVisible();
});

test("[008-AC40] the profile opens the Story archive: three columns, 9:16, day and month", async ({
  page,
}) => {
  const me = await addAccount("keeper");
  const story = await addStory(page, me, { age: 50 * HOUR });
  await addStory(page, me, { age: 30 * HOUR });
  await db.story.update({
    where: { id: story.id },
    data: { publishedAt: new Date("2026-03-05T12:00:00Z") },
  });
  await page.goto(`/${me.username}`);
  await page.getByRole("link", { name: "View archive" }).click();
  await expect(page).toHaveURL("/archive/stories");
  await expect(page.getByText("Only you can see stories")).toBeVisible();
  const cards = page.getByRole("button", { name: /^Open story from/ });
  await expect(cards).toHaveCount(2);
  const [first, second] = [await box(cards.first()), await box(cards.last())];
  expect(Math.round(second.x - first.x - first.width)).toBe(28);
  expect(first.width / first.height).toBeCloseTo(9 / 16, 2);
  await page.getByRole("link", { name: "Back" }).click();
  await expect(page).toHaveURL(`/${me.username}`);
});

for (const theme of ["light", "dark"])
  test(`[002-AC45] ${theme}: the bar is #0095f6, 3px, above everything, then fades; a dialog does not move the page`, async ({
    page,
  }) => {
    const me = await addAccount("line", {
      profile: { theme: theme.toUpperCase() },
    });
    await signIn(page, me.username);
    await page.setViewportSize({ width: 1440, height: 400 });
    // Пеш аз кушодани саҳифа: вагарна Next.js /reels-ро пешакӣ мегирад ва гузариш фаврӣ мешавад.
    let release;
    const held = new Promise((resolve) => (release = resolve));
    await page.route(
      (url) => url.pathname === "/reels",
      async (route) => {
        await held;
        await route.continue();
      },
    );
    await page.goto(`/${me.username}`);
    await expect(button(page, "New highlight")).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);

    const thumb = await page.evaluate(() => {
      const root = document.documentElement;
      return [
        window.innerWidth - root.clientWidth,
        getComputedStyle(root, "::-webkit-scrollbar-thumb").backgroundColor,
      ];
    });
    const grey = theme === "light" ? "0, 0, 0" : "255, 255, 255";
    expect(thumb).toEqual([8, `rgba(${grey}, 0.25)`]);
    // Паси равзана aria-hidden аст, барои ҳамин аз рӯи тег.
    const heading = page.locator("main h1");
    const before = (await box(heading)).x;
    await button(page, "New highlight").click();
    await expect(page.getByRole("dialog")).toBeVisible();
    expect((await box(heading)).x).toBe(before);
    await page.keyboard.press("Escape");

    await page
      .getByRole("navigation", { name: "Menu" })
      .getByRole("link", { name: "Reels" })
      .first()
      .click();
    const bar = page.locator("[data-nav-progress]");
    await expect(bar).toHaveCSS("background-color", "rgb(0, 149, 246)");
    await expect(bar).toHaveCSS("height", "3px");
    await expect(bar).toHaveCSS("z-index", "100");
    release();
    await expect(page).toHaveURL("/reels");
    await expect(bar).toHaveCount(0);
  });
