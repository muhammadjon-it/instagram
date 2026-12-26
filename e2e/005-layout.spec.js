import { expect, test } from "@playwright/test";
import { PASSWORD, signIn } from "./helpers.js";
import { addAccount, db } from "./people.js";
import { button, field, post, shot } from "./security.js";
import { WEB } from "./slot.js";

test.afterAll(() => db.$disconnect());

const SECTIONS = [
  "password",
  "two-factor",
  "sessions",
  "privacy",
  "language",
  "appearance",
  "data",
  "account",
];

// Матни буридашуда ва матне, ки контрасташ аз WCAG AA паст аст. Тугмаи хомӯш ба ҳисоб намеравад.
const problems = (page) =>
  page.evaluate(() => {
    const parse = (value) => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = value;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
      return [r, g, b, a / 255];
    };
    const over = (top, below) =>
      [0, 1, 2].map((i) => top[i] * top[3] + below[i] * (1 - top[3])).concat(1);
    const luminance = (color) => {
      const [r, g, b] = color.slice(0, 3).map((value) => {
        const part = value / 255;
        return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const backgroundOf = (el) => {
      const layers = [];
      for (let node = el; node; node = node.parentElement) {
        const color = parse(getComputedStyle(node).backgroundColor);
        if (color[3] > 0) layers.push(color);
        if (color[3] === 1) break;
      }
      return layers.reduceRight(
        (below, top) => over(top, below),
        parse(getComputedStyle(document.body).backgroundColor),
      );
    };
    const found = [];
    if (document.documentElement.scrollWidth > innerWidth)
      found.push(`wide ${document.documentElement.scrollWidth}`);
    for (const el of document.querySelectorAll("body *")) {
      const text = [...el.childNodes]
        .filter((node) => node.nodeType === 3)
        .map((node) => node.data.trim())
        .join("");
      if (!text || !el.checkVisibility() || el.closest("nav.group\\/nav"))
        continue;
      if (el.closest("option,script,style,[aria-hidden=true],:disabled"))
        continue;
      const box = el.getBoundingClientRect();
      if (box.width <= 1) continue;
      const style = getComputedStyle(el);
      if (el.scrollWidth > el.clientWidth + 1 && style.display !== "inline")
        found.push(`cut: ${text}`);
      const below = backgroundOf(el);
      const [a, b] = [
        luminance(over(parse(style.color), below)),
        luminance(below),
      ];
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (ratio < 4.5) found.push(`contrast ${ratio.toFixed(2)}: ${text}`);
    }
    return found;
  });

for (const width of [360, 1440])
  for (const theme of ["LIGHT", "DARK"])
    test(`[005-AC50] all pages at ${width} px, ${theme}, three languages`, async ({
      page,
      context,
    }, info) => {
      test.setTimeout(90_000);
      await page.setViewportSize({ width, height: 900 });
      const me = await addAccount("layout");
      const other = await addAccount("layout_friend");
      const clean = async (name) =>
        expect(await problems(page), name).toEqual([]);
      const name = (page, locale) => `${page}-${theme}-${width}-${locale}`;
      for (const locale of ["tg", "ru", "en"]) {
        await page.goto("about:blank");
        await context.clearCookies();
        await signIn(page, me.username);
        await page.request.patch("/api/settings", {
          data: { theme, language: locale },
        });
        await page.goto("/settings");
        await expect(page.locator("html")).toHaveAttribute("lang", locale);
        await expect(page.locator("html")).toHaveAttribute(
          "data-theme",
          theme.toLowerCase(),
        );
        await clean(name("list", locale));
        for (const section of SECTIONS) {
          await page.goto(`/settings/${section}`);
          await expect(page.getByRole("heading", { level: 2 })).toBeVisible();
          await expect(page.locator("main .animate-pulse")).toHaveCount(0);
          await clean(name(section, locale));
          if (section === "two-factor" && locale === "tg")
            await shot(page, info, `layout-${name(section, locale)}`);
        }
        // Ҳазф: форма ва тасдиқ.
        const buttons = page.getByRole("main").getByRole("button");
        await buttons.last().click();
        await page.locator("input[name=password]").fill(PASSWORD);
        await page.keyboard.press("Enter");
        await expect(page.getByRole("dialog")).toBeVisible();
        await clean(name("delete dialog", locale));
        await page.keyboard.press("Escape");
        // 2FA бо QR.
        await page.goto("/settings/two-factor");
        await page.getByRole("radio").first().check();
        await page.getByRole("main").getByRole("button").last().click();
        await page.locator("input[name=password]").fill(PASSWORD);
        await page.keyboard.press("Enter");
        await expect(page.locator("input[name=code]")).toBeVisible();
        await clean(name("qr", locale));
        if (locale === "tg")
          await shot(page, info, `layout-${name("qr", locale)}`);
        // More ва равзанаҳояш.
        await post(page, "/auth/login", {
          username: other.username,
          password: PASSWORD,
          add: true,
        });
        await page.request.patch("/api/settings", {
          data: { theme, language: locale },
        });
        for (const [index, title] of [
          [4, "report"],
          [5, "switch"],
          [6, "logout"],
        ]) {
          await page.goto(`/${other.username}`);
          await (
            width === 360
              ? page.locator("main [aria-haspopup=menu]:visible").first()
              : page.locator("nav [aria-haspopup=menu]:visible").last()
          ).click();
          const items = page.getByRole("menuitem");
          await expect(items).toHaveCount(7);
          await clean(name("more", locale));
          if (index === 4 && locale === "tg")
            await shot(page, info, `layout-${name("more", locale)}`);
          await items.nth(index).click();
          await expect(page.getByRole("dialog")).toBeVisible();
          await expect(page.locator(".animate-pulse")).toHaveCount(0);
          await clean(name(title, locale));
        }
        // Саҳифаҳои меҳмон.
        await page.request.post("/api/auth/logout", { data: { all: true } });
        await context.addCookies([
          { name: "ig_lang", value: locale, url: WEB },
        ]);
        await page.goto("/password/reset");
        await expect(page.locator("html")).toHaveAttribute("lang", locale);
        await expect(page.locator("html")).toHaveAttribute(
          "data-theme",
          theme.toLowerCase(),
        );
        await clean(name("reset", locale));
        await page
          .locator("input[name=login]")
          .fill(`nobody_${locale}_${width}_${theme}`);
        await page.keyboard.press("Enter");
        await expect(page.locator("input[name=code]")).toBeVisible();
        await clean(name("reset code", locale));
        if (locale === "tg")
          await shot(page, info, `layout-${name("reset", locale)}`);
      }
    });

test("[005-AC51] Settings works with the keyboard only and names every control", async ({
  page,
}) => {
  const me = await addAccount("keys");
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, me.username);
  // Ҳар майдон ва тугма ном дорад.
  for (const section of SECTIONS) {
    await page.goto(`/settings/${section}`);
    await expect(page.getByRole("heading", { level: 2 })).toBeVisible();
    await expect(page.locator("main .animate-pulse")).toHaveCount(0);
    const controls = page.locator(
      "main :is(a, button, input, select, textarea):visible:not([aria-hidden=true])",
    );
    for (const control of await controls.all())
      await expect(control).toHaveAccessibleName(/\S/);
  }
  const focus = () =>
    page.evaluate(() => {
      const el = document.activeElement;
      const row = el.closest("label") ?? el;
      return {
        name: el.name || el.getAttribute("aria-label") || el.innerText,
        visible:
          getComputedStyle(el).outlineStyle !== "none" ||
          getComputedStyle(row).outlineStyle !== "none",
      };
    });
  const tabTo = async (name) => {
    for (let i = 0; i < 40; i += 1) {
      await page.keyboard.press("Tab");
      const now = await focus();
      expect(now.visible, now.name).toBe(true);
      if (now.name?.startsWith(name)) return;
    }
    throw new Error(`no focus on ${name}`);
  };
  await page.goto("/settings");
  await expect(page.getByRole("searchbox")).toBeVisible();
  await tabTo("Password");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/settings/password");
  await expect(field(page, "Current password")).toBeVisible();
  await tabTo("password");
  await page.keyboard.type("wrong-one");
  await tabTo("newPassword");
  await page.keyboard.type("sadbarg-2027");
  await page.keyboard.press("Enter");
  // Хатои майдон ба экранхон пайваст аст.
  await expect(field(page, "Current password")).toHaveAccessibleDescription(
    "The password is wrong",
  );
  await page.goto("/settings/account");
  await expect(button(page, "Delete account")).toBeVisible();
  await tabTo("Delete account");
  await page.keyboard.press("Enter");
  await tabTo("password");
  await page.keyboard.type(PASSWORD);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(button(page, "Delete account")).toBeVisible();
});
