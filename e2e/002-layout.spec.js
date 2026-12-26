import { expect, test } from "@playwright/test";
import { codeFor, signIn, unique } from "./helpers.js";
import { WEB } from "./slot.js";

// Скриншотҳо барои evidence танҳо бо EVIDENCE=папка нав мешаванд.
const { EVIDENCE } = process.env;
const LOCALES = ["tg", "ru", "en"];
const HEADINGS = { tg: "Сабти ном", ru: "Регистрация", en: "Sign up" };

// Матни буридашуда: мундариҷа аз қуттии худ калон аст ва пинҳон мешавад.
const clipped = (page) =>
  page.evaluate(() => {
    const wide = document.documentElement.scrollWidth - innerWidth;
    const cut = [...document.querySelectorAll("h1,p,a,button,label,legend")]
      .filter((el) => el.checkVisibility() && !el.closest("nav"))
      .filter((el) => el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 1)
      .map((el) => el.textContent);
    return { wide: Math.max(0, wide), cut };
  });
const fits = async (page, name) =>
  expect(await clipped(page), name).toEqual({ wide: 0, cut: [] });
// Рӯз, моҳ ва сол: ҳар матни рӯйхат бояд дар select пурра намоён бошад.
const datesFit = async (page, name) => {
  const cut = await page.locator("form select").evaluateAll((selects) =>
    selects.flatMap((select) => {
      const style = getComputedStyle(select);
      const ctx = document.createElement("canvas").getContext("2d");
      ctx.font = style.font;
      const room =
        select.clientWidth -
        parseFloat(style.paddingLeft) -
        parseFloat(style.paddingRight);
      return [...select.options]
        .map(({ text }) => [text, ctx.measureText(text).width])
        .filter(([, width]) => width > room)
        .map(([text, width]) => `${text}: ${width.toFixed(1)} > ${room}`);
    }),
  );
  expect(cut, `dates ${name}`).toEqual([]);
};
const setLocale = (context, value) =>
  context.addCookies([{ name: "ig_lang", value, url: WEB }]);

for (const width of [360, 1440])
  test(`[002-AC28] [002-AC42] all pages fit ${width} px in three languages`, async ({
    page,
    context,
  }, info) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width, height: 900 });
    const shot = (name) =>
      page.screenshot({
        path: EVIDENCE
          ? `${EVIDENCE}/${name}-${width}.png`
          : info.outputPath(`${name}.png`),
      });
    for (const locale of LOCALES) {
      await setLocale(context, locale);
      await page.goto("/login");
      await expect(page.locator("input[name=username]")).toBeVisible();
      await fits(page, `login ${locale}`);
      if (locale === "tg") await shot("login");
      await page.goto("/signup");
      await expect(
        page.getByRole("heading", { name: HEADINGS[locale] }),
      ).toBeVisible();
      await page.locator("form button[type=submit]").click();
      await expect(page.locator("[aria-invalid=true]").first()).toBeVisible();
      await fits(page, `signup ${locale}`);
      await datesFit(page, locale);
      await shot(`002-AC28-${locale}`);
      if (locale === "tg") await shot("signup-errors");
    }

    const username = unique();
    const email = `${username}@example.test`;
    await page.reload();
    await page.locator("input[name=contact]").fill(email);
    await page.locator("input[name=password]").fill("gulu-bulbul");
    await page.getByLabel("Day").selectOption("1");
    await page.getByLabel("Month").selectOption("1");
    await page.getByLabel("Year").selectOption("2000");
    await page.locator("input[name=username]").fill(username);
    await page.locator("form button[type=submit]").click();
    await expect(page.locator("input[name=code]")).toBeVisible();
    await fits(page, "code");
    await shot("code");
    await page.locator("input[name=code]").fill(await codeFor(email));
    await page.keyboard.press("Enter");
    await expect(page.getByText(`@${username}`)).toBeVisible();

    const { account } = await (await page.request.get("/api/auth/me")).json();
    for (const locale of LOCALES) {
      await page.request.patch(`/api/profiles/${account.id}`, {
        data: { language: locale },
      });
      for (const path of ["/", "/explore", `/${username}`, "/notifications"]) {
        await page.goto(path);
        await expect(page.locator("html")).toHaveAttribute("lang", locale);
        await expect(page.getByRole("main")).toBeVisible();
        await fits(page, `${path} ${locale}`);
      }
      await page.goto("/");
      await expect(page.getByRole("main")).toBeVisible();
      if (width > 768) {
        const nav = page.getByRole("navigation").first();
        await nav.hover();
        await expect
          .poll(async () => (await nav.boundingBox()).width)
          .toBe(238);
        // Номи ҳар банд дар менюи васеъ пурра меғунҷад.
        const long = await nav.evaluate((el) =>
          [...el.querySelectorAll("a, button")]
            .filter((item) => item.scrollWidth > item.clientWidth)
            .map((item) => item.textContent),
        );
        expect(long, locale).toEqual([]);
      }
      if (locale === "tg") await shot("home");
    }
  });

test("[002-AC42] colours and sizes match DESIGN-TZ", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/login");
  const style = (locator) =>
    locator.evaluate((el) => {
      const s = getComputedStyle(el);
      return [s.height, s.borderRadius, s.backgroundColor, s.color].join(" ");
    });
  await page.locator("input[name=username]").fill("a");
  await page.locator("input[name=password]").fill("b");
  await page.mouse.move(1, 1);
  const button = page.locator("form button[type=submit]");
  await expect
    .poll(() => style(button))
    .toBe("44px 22px rgb(74, 93, 249) rgb(255, 255, 255)");
  expect(await style(page.locator("input[name=username]"))).toBe(
    "60px 16px rgb(255, 255, 255) rgb(12, 16, 20)",
  );
  await signIn(page, "madina");
  await page.goto("/");
  const home = page
    .getByRole("navigation")
    .first()
    .getByRole("link", { name: "Home" });
  expect((await style(home)).split(" ").slice(0, 2)).toEqual(["56px", "12px"]);
  const box = await page.getByRole("complementary").boundingBox();
  expect(box.width).toBe(319);
});

test("[002-AC29] whole menu works from the keyboard with names and focus", async ({
  page,
}) => {
  await signIn(page, "madina");
  await page.goto("/");
  await expect(page.getByRole("navigation").first()).toBeVisible();
  const seen = [];
  for (let i = 0; i < 9; i += 1) {
    await page.keyboard.press("Tab");
    const { name, outline } = await page.evaluate(() => {
      const el = document.activeElement;
      return {
        name: el.getAttribute("aria-label") || el.innerText.trim(),
        outline: getComputedStyle(el).outlineStyle,
      };
    });
    expect(name, `item ${i}`).not.toBe("");
    expect(outline, name).toBe("solid");
    seen.push(name.split("\n").at(-1));
  }
  expect(seen.at(-1)).toBe("More");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitemradio").first()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "More" })).toBeFocused();
});
