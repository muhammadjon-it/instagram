import { expect, test } from "@playwright/test";
import { signIn } from "./helpers.js";

const visibleNav = (page) =>
  page.getByRole("navigation", { name: "Main menu" });
const panel = (page) => page.getByRole("dialog", { name: "Notifications" });
const open = async (page, width, path = "/") => {
  await page.setViewportSize({ width, height: 900 });
  // Дар давра саҳифаи пешина кушода аст: дархостҳояш ба вуруди нав халал мерасонанд.
  await page.goto("about:blank");
  await signIn(page, "madina");
  await page.goto(path);
  await expect(visibleNav(page)).toBeVisible();
};
const labels = (page) =>
  visibleNav(page)
    .locator("a, button")
    .evaluateAll((items) =>
      items.map(
        (item) =>
          item.getAttribute("aria-label") ?? item.innerText.trim() ?? "",
      ),
    );
const width = async (locator) => (await locator.boundingBox()).width;

test("[002-AC18] 1200 px and wider: left menu, centre and own profile", async ({
  page,
}) => {
  await open(page, 1200);
  await page.mouse.move(700, 500);
  await expect.poll(() => width(visibleNav(page))).toBe(72);
  await expect(page.getByRole("complementary")).toContainText("madina");
  await expect(page.getByRole("main")).toBeVisible();
  const names = await labels(page);
  expect(names.map((name) => name.split("\n").at(-1))).toEqual([
    "Instagram",
    "Home",
    "Reels",
    "Messages",
    "Search",
    "Notifications",
    "Create",
    "Profile",
    "More",
  ]);
});

test("[002-AC19] 768 and 1199 px: same menu, no right panel", async ({
  page,
}) => {
  for (const size of [768, 1199]) {
    await open(page, size);
    await expect.poll(() => width(visibleNav(page))).toBe(72);
    await expect(page.getByRole("complementary")).toBeHidden();
  }
});

test("[002-AC20] 767 px: Create, feeds and notifications above, five items below", async ({
  page,
}) => {
  await open(page, 767);
  const bottom = await visibleNav(page).boundingBox();
  // Панели гирд 16px аз поён.
  expect(Math.round(bottom.y + bottom.height)).toBe(884);
  const top = page.getByRole("banner");
  await expect(top.getByRole("button", { name: "Create" })).toBeVisible();
  await expect(top.getByRole("button", { name: "Instagram" })).toBeVisible();
  await expect(top.getByRole("link", { name: "Notifications" })).toBeVisible();
  const items = visibleNav(page).locator("a, button");
  const names = ["Home", "Reels", "Messages", "Search", "Profile"];
  await expect(items).toHaveCount(names.length);
  for (const [i, name] of names.entries())
    await expect(items.nth(i)).toHaveAccessibleName(name);
  await expect(page.getByRole("complementary")).toBeHidden();
});

test("[002-AC20] [012-AC1] phone: Following and Favorites from the logo, own profile has its own bar", async ({
  page,
}) => {
  await open(page, 393);
  const top = page.getByRole("banner").filter({ visible: true }).first();
  for (const [name, path] of [
    ["Following", "/?variant=following"],
    ["Favorites", "/?variant=favorites"],
  ]) {
    await top.getByRole("button", { name: "Instagram" }).click();
    await page.getByRole("menuitem", { name }).click();
    await expect(page).toHaveURL(path);
    await expect(top).toContainText(name);
    await top.getByRole("link", { name: "Back" }).click();
    await expect(page).toHaveURL("/");
  }
  await visibleNav(page).getByRole("link", { name: "Profile" }).click();
  await expect(page).toHaveURL("/madina");
  await expect(top.getByRole("button", { name: "Create" })).toBeVisible();
  await expect(top.getByRole("button", { name: "More" })).toBeVisible();
  await expect(top.getByRole("button", { name: "Instagram" })).toHaveCount(0);
  await expect(top.getByRole("link", { name: "Notifications" })).toHaveCount(0);
  await page
    .getByRole("main")
    .getByRole("button", { name: "Switch accounts" })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Switch accounts" }),
  ).toBeVisible();
});

test("[002-AC21] menu opens sections and marks the active one", async ({
  page,
}) => {
  await open(page, 1300);
  const sections = [
    ["Reels", "/reels"],
    ["Search", "/explore"],
    ["Messages", "/direct"],
    ["Profile", "/madina"],
    ["Home", "/"],
  ];
  for (const [name, path] of sections) {
    const link = visibleNav(page).getByRole("link", { name, exact: true });
    await link.click();
    await expect(page).toHaveURL(path);
    await expect(link).toHaveAttribute("aria-current", "page");
    await expect(
      visibleNav(page).locator("[aria-current]:visible"),
    ).toHaveCount(1);
  }
  await page.goto("/reels");
  await page.getByRole("link", { name: "Instagram" }).click();
  await expect(page).toHaveURL("/");
});

test("[002-AC38] hover differs from normal and from active", async ({
  page,
}) => {
  await open(page, 1300);
  const look = (name) =>
    visibleNav(page)
      .getByRole("link", { name, exact: true })
      .evaluate((el) => {
        const { backgroundColor, fontWeight } = getComputedStyle(el);
        return `${backgroundColor} ${fontWeight}`;
      });
  const normal = await look("Reels");
  await visibleNav(page).getByRole("link", { name: "Reels" }).hover();
  await expect.poll(() => look("Reels")).toBe("rgb(243, 245, 247) 400");
  expect(normal).toBe("rgba(0, 0, 0, 0) 400");
  expect(await look("Home")).toBe("rgba(0, 0, 0, 0) 700");
});

test("[002-AC46] menu expands over the page on hover and on keyboard focus", async ({
  page,
}) => {
  await open(page, 1300);
  // Лента бо дархост меояд: аввал мунтазири он.
  await expect(page.getByRole("main")).toContainText("@madina");
  const main = await page.getByRole("main").boundingBox();
  await visibleNav(page).hover();
  await expect.poll(() => width(visibleNav(page))).toBe(238);
  await expect(page.getByText("Reels").first()).toHaveCSS("opacity", "1");
  expect(await page.getByRole("main").boundingBox()).toEqual(main);
  await page.mouse.move(800, 500);
  await expect.poll(() => width(visibleNav(page))).toBe(72);
  await page.keyboard.press("Tab");
  await expect.poll(() => width(visibleNav(page))).toBe(238);
});

test("[002-AC25] badge for 3, none for 0", async ({ page }) => {
  await page.route("**/api/auth/me", async (route) => {
    const response = await route.fetch();
    const json = await response.json();
    const unread = { messages: 3, notifications: 0 };
    await route.fulfill({ response, json: { ...json, unread } });
  });
  for (const size of [1300, 400]) {
    await open(page, size);
    await expect(
      visibleNav(page).getByRole("link", { name: "Messages" }),
    ).toHaveAccessibleName(/unread: 3/);
    await expect(page.getByText("unread: 0")).toHaveCount(0);
  }
});

test("[002-AC22] notifications: side panel with Esc and close, phone page", async ({
  page,
}) => {
  await open(page, 1000, "/explore");
  const button = visibleNav(page).getByRole("button", {
    name: "Notifications",
  });
  await button.click();
  await expect(panel(page).getByRole("group")).toContainText("Requests");
  await expect(page).toHaveURL("/explore");
  await page.keyboard.press("Escape");
  await expect(panel(page)).toBeHidden();
  await button.click();
  await panel(page).getByRole("button", { name: "Close" }).click();
  await expect(panel(page)).toBeHidden();
  await button.click();
  await expect(panel(page)).toBeVisible();
  await button.click();
  await expect(panel(page)).toBeHidden();

  await page.setViewportSize({ width: 400, height: 800 });
  await page.goto("/explore");
  await page
    .getByRole("banner")
    .getByRole("link", { name: "Notifications" })
    .click();
  await expect(page).toHaveURL("/notifications");
  await page.getByRole("banner").getByRole("link").first().click();
  await expect(page).toHaveURL("/");
});

test("[002-AC23] [002-AC34] Create shows four choices, Live opens its page and leads back", async ({
  page,
}) => {
  for (const size of [1300, 400]) {
    await open(page, size);
    await page
      .getByRole("button", { name: "Create", exact: true })
      .filter({ visible: true })
      .click();
    await expect(page.getByRole("menuitem")).toHaveCount(4);
    await page.getByRole("menuitem", { name: "Live", exact: true }).click();
    await expect(page).toHaveURL("/create/live");
    await expect(
      page.getByRole("heading", { name: "Live video" }),
    ).toBeVisible();
    // madina обуначиёни кофӣ надорад: саҳифа сабабро мегӯяд ва ба Home мебарад.
    await page.getByRole("link", { name: "Go to Home" }).click();
    await expect(page).toHaveURL("/");
  }
});

test("[002-AC24] [002-AC16] More on three widths saves the language", async ({
  page,
}) => {
  for (const size of [1300, 800, 400]) {
    await open(page, size, size === 400 ? "/madina" : "/");
    await page.getByRole("button", { name: "More" }).click();
    await expect(page.getByRole("menuitem", { name: "Log out" })).toBeVisible();
    const saved = page.waitForResponse("**/api/profiles/*");
    await page.getByRole("menuitemradio", { name: "Русский" }).click();
    await expect(page.getByRole("menuitem", { name: "Выйти" })).toBeVisible();
    expect((await saved).status()).toBe(200);
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "ru");
    await page.getByRole("button", { name: "Ещё" }).click();
    const back = page.waitForResponse("**/api/profiles/*");
    await page.getByRole("menuitemradio", { name: "English" }).click();
    await back;
  }
});

test("[002-AC16] language that was not saved goes back with a message", async ({
  page,
}) => {
  await open(page, 1300);
  await page.route("**/api/profiles/*", (route) => route.abort());
  await page.getByRole("button", { name: "More" }).click();
  await page.getByRole("menuitemradio", { name: "Тоҷикӣ" }).click();
  await expect(
    page.getByText(/Couldn't connect|Пайвастшавӣ нашуд/),
  ).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("[002-AC37] empty Home shows the name and says there are no posts", async ({
  page,
}) => {
  await open(page, 1300);
  await expect(page.getByRole("main")).toContainText("@madina");
  await expect(page.getByRole("main")).toContainText("No posts yet");
});

test("[002-AC41] offline bar, page stays, bar goes away", async ({
  page,
  context,
}) => {
  await open(page, 1300);
  // Лента бо дархост меояд: аввал мунтазири он.
  await expect(page.getByRole("main")).toContainText("@madina");
  await context.setOffline(true);
  await expect(page.getByText("You are offline")).toBeVisible();
  await visibleNav(page).getByRole("link", { name: "Reels" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("main")).toContainText("@madina");
  await context.setOffline(false);
  await expect(page.getByText("You are offline")).toBeHidden();
  await visibleNav(page).getByRole("link", { name: "Reels" }).click();
  await expect(page).toHaveURL("/reels");
});

test("[002-AC41] offline bar uses the language just chosen in More", async ({
  page,
  context,
}) => {
  await open(page, 1300);
  await page.getByRole("button", { name: "More" }).click();
  await page.route("**/api/profiles/*", (route) => route.fulfill({ json: {} }));
  await page.getByRole("menuitemradio", { name: "Русский" }).click();
  await expect(page.getByRole("menuitem", { name: "Выйти" })).toBeVisible();
  await context.setOffline(true);
  await expect(page.getByText("Нет подключения к интернету")).toBeVisible();
  await context.setOffline(false);
});

test("[002-AC42] active icon is filled, secondary button has its colour", async ({
  page,
}) => {
  await open(page, 1300);
  const fill = (name) =>
    visibleNav(page)
      .getByRole("link", { name, exact: true })
      .locator("svg")
      .evaluate((el) => getComputedStyle(el).fill);
  expect(await fill("Home")).toBe("rgb(12, 16, 20)");
  expect(await fill("Messages")).toBe("none");
  await page.goto("/create/live");
  await expect(page.getByRole("link", { name: "Go to Home" })).toHaveCSS(
    "background-color",
    "rgb(240, 242, 245)",
  );
});

test("[002-AC42] menu icons, spacing and active icons follow Instagram", async ({
  page,
}) => {
  await open(page, 1300);
  const item = (name) =>
    visibleNav(page).getByRole("link", { name, exact: true });
  const look = (name) =>
    item(name)
      .locator("svg")
      .evaluate((el) => {
        const { fill, strokeWidth } = getComputedStyle(el);
        return [fill, strokeWidth];
      });
  const ink = "rgb(12, 16, 20)";
  // Қадами бандҳо 56px аст, лого як ранг дорад.
  const tops = [];
  for (const name of ["Instagram", "Home", "Reels", "Messages", "Search"])
    tops.push((await item(name).boundingBox()).y);
  expect(tops.slice(1).map((y, i) => y - tops[i])).toEqual([56, 56, 56, 56]);
  await expect(item("Instagram").locator("svg")).toHaveCSS("stroke", ink);
  for (const name of ["Reels", "Messages", "Search"])
    expect(await look(name)).toEqual(["none", "2px"]);
  // Дар instagram.com чен шуд: банд аз 12 то 226px, иконка дар 24px.
  await visibleNav(page).hover();
  await expect.poll(() => width(visibleNav(page))).toBe(238);
  const box = await item("Reels").boundingBox();
  expect([box.x, box.width]).toEqual([12, 214]);
  expect((await item("Reels").locator("svg").boundingBox()).x).toBe(24);
  // Фаъол: шакл пур мешавад, ҷустуҷӯ танҳо ғафс мешавад.
  for (const [name, path, active] of [
    ["Home", "/", [ink, "2px"]],
    ["Reels", "/reels", [ink, "2px"]],
    ["Messages", "/direct", [ink, "2px"]],
    ["Search", "/explore", ["none", "3px"]],
  ]) {
    await page.goto(path);
    await expect(item(name)).toHaveAttribute("aria-current", "page");
    expect(await look(name)).toEqual(active);
  }
  // Тафсили дохили шакли пур бо ранги замина намоён мемонад.
  await page.goto("/reels");
  await expect(item("Reels").locator("svg path")).toHaveCSS(
    "stroke",
    "rgb(255, 255, 255)",
  );
});

test("[002-AC21] open profile is visibly marked in every menu", async ({
  page,
}) => {
  for (const size of [1300, 400]) {
    await open(page, size);
    const ring = () =>
      visibleNav(page)
        .getByRole("link", { name: "Profile", exact: true })
        .locator("span")
        .first()
        .evaluate((el) => getComputedStyle(el).boxShadow);
    expect(await ring()).toBe("none");
    await page.goto("/madina");
    await expect(visibleNav(page)).toBeVisible();
    // Ҳалқа ба акс часпидааст: як соя, бе холигии сафед.
    expect(await ring()).toMatch(/rgb\(12, 16, 20\) 0px 0px 0px 2px/);
    expect(await ring()).not.toMatch(/0px 0px 0px 4px/);
  }
});
