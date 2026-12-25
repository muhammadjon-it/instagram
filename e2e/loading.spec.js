import { expect, test } from "@playwright/test";
import { signIn } from "./helpers.js";
import { addAccount, db, publish } from "./people.js";
import { photo } from "./posts.js";

test.use({ viewport: { width: 1280, height: 900 } });
test.afterAll(() => db.$disconnect());

// Ҷавоби сервери Next.js барои саҳифаи нав нигоҳ дошта мешавад, то даъвати release().
async function slowPages(page, { prefetch }) {
  let release;
  const wait = new Promise((resolve) => (release = resolve));
  await page.route("**/*", async (route) => {
    const headers = route.request().headers();
    if (headers.rsc && (prefetch || !headers["next-router-prefetch"]))
      await wait;
    await route.continue().catch(() => {});
  });
  return release;
}
const skeleton = (page) =>
  page.locator("main [role=status] .animate-pulse, main .animate-spin").first();
const bar = (page) => page.locator("[data-nav-progress]");

test("[002-AC45] every inside page shows its Skeleton at once, the old page does not stay", async ({
  page,
}) => {
  const me = await addAccount("loader");
  await signIn(page, me.username);
  await page.goto("/", { waitUntil: "networkidle" });
  const release = await slowPages(page, { prefetch: false });
  const menu = page.getByRole("navigation", { name: "Menu" }).first();
  for (const [name, path] of [
    ["Reels", "/reels"],
    ["Profile", `/${me.username}`],
    ["Messages", "/direct"],
  ]) {
    await menu.getByRole("link", { name }).first().click();
    await expect(page).toHaveURL(path);
    await expect(skeleton(page)).toBeVisible();
  }
  release();
  await expect(page.getByText("Not ready yet")).toBeVisible();
  await expect(skeleton(page)).toHaveCount(0);
});

test("[002-AC45] the bar shows while even the Skeleton has not come, then goes away", async ({
  page,
}) => {
  await signIn(page, "madina");
  const release = await slowPages(page, { prefetch: true });
  await page.goto("/explore");
  await page.getByRole("link", { name: "Reels" }).first().click();
  await expect(bar(page)).toBeVisible();
  release();
  await expect(page).toHaveURL("/reels");
  await expect(bar(page)).toHaveCount(0);
});

test("[002-AC45] the bar shows on a change without a link, and while an account is leaving", async ({
  page,
}) => {
  const me = await addAccount("opener");
  await publish(page, me, [await photo()], { caption: "салом" });
  await page.goto(`/${me.username}`, { waitUntil: "networkidle" });
  await page.setViewportSize({ width: 390, height: 844 });
  const release = await slowPages(page, { prefetch: true });
  await page.getByRole("tabpanel").locator("li button, li a").first().click();
  await expect(bar(page)).toBeVisible();
  release();
  await expect(page).toHaveURL(/\/p\//);
  await expect(bar(page)).toHaveCount(0);

  // Ҳангоми кушодани пурраи саҳифа Playwright интизор мемонад, пас хатро худи саҳифа қайд мекунад.
  await page.evaluate(() =>
    new MutationObserver(() => {
      if (document.querySelector("[data-nav-progress]"))
        sessionStorage.setItem("bar", "seen");
    }).observe(document.body, { subtree: true, childList: true }),
  );
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.locator("nav [aria-haspopup=menu]:visible").last().click();
  await page.getByRole("menuitem", { name: "Log out" }).click();
  await expect(page).toHaveURL("/login");
  expect(await page.evaluate(() => sessionStorage.getItem("bar"))).toBe("seen");
});
