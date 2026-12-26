import { expect, test } from "@playwright/test";
import messages from "../client/src/features/business/messages.ts";
import {
  addAccount,
  addBusiness,
  db,
  loaded,
  photo,
  publish,
  publishReel,
  shot,
  signIn,
} from "./business.js";

test.afterAll(() => db.$disconnect());

// Рӯйхати он чи аз экран берун мебарояд ё саҳифаро ба паҳлӯ мелағжонад. Холӣ: ҳама меғунҷад.
const outside = (
  page,
  selector = "main a, main button, main input:not([aria-hidden])",
) =>
  page.evaluate(
    (selector) =>
      [document.documentElement, ...document.querySelectorAll(selector)]
        .filter((el) => {
          const { left, right, width } = el.getBoundingClientRect();
          const edge = Math.max(right, el.matches("html") ? el.scrollWidth : 0);
          return width >= 2 && (left < -1 || edge > window.innerWidth + 1);
        })
        .map((el) => el.outerHTML.slice(0, 120)),
    selector,
  );

for (const width of [360, 1440])
  test(`[011-AC27] [011-AC7] every Business screen fits ${width} px in three languages, light and dark`, async ({
    browser,
  }) => {
    test.setTimeout(120_000);
    const page = await (
      await browser.newContext({ viewport: { width, height: 800 } })
    ).newPage();
    const profile = { displayName: "Абдураҳмони Муҳаммадҷонзодаи Хуҷандӣ" };
    const shop = await addBusiness(
      "a_long_shop_name",
      {
        category: "NONPROFIT",
        phone: "+992901234567",
        email: "a.very.long.contact.address@long-company-name.example.tj",
        address: "Душанбе, хиёбони Рӯдакӣ, бинои 100, ошёнаи 5, дафтари 512",
        showPhone: true,
        showEmail: true,
        showAddress: true,
      },
      { profile },
    );
    const closed = await addAccount("closed", { visibility: "PRIVATE" });
    const viewer = await addAccount("viewer");
    const reel = await publishReel(page, shop, {
      caption: `${"Калимаидарозибефосила".repeat(4)} тавсиф`,
    });
    await publish(page, shop, [await photo()], { caption: "Моли нав" });
    const as = async (who, language, theme) => {
      await db.profile.update({
        where: { accountId: who.id },
        data: { language, theme },
      });
      await page.goto("about:blank");
      await page.context().clearCookies();
      await signIn(page, who.username);
    };
    for (const [language, theme] of [
      ["tg", "LIGHT"],
      ["ru", "DARK"],
      ["en", "LIGHT"],
    ]) {
      const t = messages[language];
      const check = async (screen, selector) => {
        await loaded(page);
        const name = `011-AC27-${screen}-${width}-${language}-${theme.toLowerCase()}`;
        expect(await outside(page, selector), name).toEqual([]);
        await shot(page, name);
      };
      await as(shop, language, theme);
      await page.goto("/business");
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        t.dashboard,
      );
      await expect(page.locator("#content ~ ul li")).toHaveCount(2);
      await check("dashboard");
      await page.goto(`/business/posts/${reel.id}`);
      await expect(page.getByText(t.watched)).toBeVisible();
      await check("post");
      await page.goto("/settings/business");
      await expect(page.getByLabel(t.address, { exact: true })).toBeVisible();
      await check("edit");
      await page.goto(`/${shop.username}`);
      await expect(page.getByText(t.dashboardHint)).toBeVisible();
      await check("own");

      await as(viewer, language, theme);
      await page.goto(`/${shop.username}`);
      await expect(page.getByText(t.categories.NONPROFIT)).toBeVisible();
      await check("profile");
      await page.getByRole("button", { name: t.contact, exact: true }).click();
      await expect(page.getByRole("dialog").getByRole("link")).toHaveCount(2);
      await check("contact", "[role=dialog] a, [role=dialog] button");

      await as(closed, language, theme);
      await page.goto("/settings/business");
      await page.getByRole("button", { name: t.switch }).click();
      const box = page.getByRole("dialog");
      for (const step of ["features", "category", "contact", "confirm"]) {
        await expect(
          box.getByRole("heading", { name: t.steps[step] }),
        ).toBeVisible();
        await check(`step-${step}`, "[role=dialog] a, [role=dialog] button");
        if (step === "category")
          await box.getByRole("radio", { name: t.categories.OTHER }).check();
        if (step !== "confirm")
          await box.getByRole("button", { name: t.next, exact: true }).click();
      }
      await expect(
        box.getByRole("button", { name: t.makePublic }),
      ).toBeInViewport({ ratio: 1 });
    }
  });

test("[011-AC27] the switch, the contact and the period work with the keyboard only", async ({
  browser,
}) => {
  test.setTimeout(60_000);
  const page = await (
    await browser.newContext({
      viewport: { width: 1280, height: 800 },
      reducedMotion: "reduce",
    })
  ).newPage();
  const me = await addAccount("typist");
  await signIn(page, me.username);
  await page.goto("/settings/business");
  const focus = async (name) => {
    for (let i = 0; i < 60; i += 1) {
      await page.keyboard.press("Tab");
      const label = await page.evaluate(() => {
        const el = document.activeElement;
        return (
          el?.getAttribute("aria-label") ?? (el?.labels?.[0] ?? el)?.textContent
        );
      });
      if (label === name) return;
    }
    throw new Error(`Tab does not reach ${name}`);
  };
  const box = page.getByRole("dialog");
  await expect(
    page.getByRole("button", { name: "Switch to Business" }),
  ).toBeVisible();
  await focus("Switch to Business");
  await page.keyboard.press("Enter");
  await focus("Next");
  await page.keyboard.press("Enter");
  await expect(box.getByRole("group").first()).toBeFocused();
  await focus("Blogger");
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowDown");
  await expect(box.getByRole("radio", { name: "Artist" })).toBeChecked();
  await focus("Next");
  await page.keyboard.press("Enter");
  await focus("Phone");
  await page.keyboard.type("+992901234567");
  await focus("Show phone on profile");
  await page.keyboard.press("Space");
  await focus("Next");
  await page.keyboard.press("Enter");
  await focus("Switch to Business");
  await expect
    .poll(() =>
      page.evaluate(
        () => getComputedStyle(document.activeElement).outlineStyle,
      ),
    )
    .not.toBe("none");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/business");
  await expect(page.getByText("Last 7 days")).toBeVisible();
  await focus("Week");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText("Last 30 days")).toBeVisible();
  const row = await db.business.findUnique({ where: { accountId: me.id } });
  expect([row.category, row.phone, row.showPhone]).toEqual([
    "ARTIST",
    "+992901234567",
    true,
  ]);
});
