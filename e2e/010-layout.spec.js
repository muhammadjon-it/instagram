import { expect, test } from "@playwright/test";
import settings from "../client/src/features/settings/messages.ts";
import messages from "../client/src/features/reels/messages.ts";
import { loaded } from "./posts.js";
import {
  addAccount,
  addFollow,
  call,
  clip,
  copyReel,
  current,
  db,
  playing,
  publishReel,
  shot,
  signIn,
} from "./reels.js";

test.afterAll(() => db.$disconnect());

const fits = (page) =>
  page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );
// Тугма ё пайванди намоён аз экран берун намебарояд.
const inside = (page, selector) =>
  page.evaluate(
    (selector) =>
      [...document.querySelectorAll(selector)].every((el) => {
        const { left, right, width } = el.getBoundingClientRect();
        return !width || (left >= 0 && right <= window.innerWidth + 1);
      }),
    selector,
  );

for (const width of [360, 1440])
  test(`[010-AC39] every Reels screen fits ${width} px in three languages, light and dark`, async ({
    browser,
  }) => {
    test.setTimeout(120_000);
    const page = await (
      await browser.newContext({ viewport: { width, height: 800 } })
    ).newPage();
    const author = await addAccount("a_very_long_author_name", {
      profile: { displayName: "Абдураҳмони Муҳаммадҷонзодаи Хуҷандӣ" },
    });
    const me = await addAccount("reader");
    await addFollow(me, author);
    const reel = await publishReel(page, author, {
      caption: `${"Калимаидарозибефосила".repeat(4)} #кӯҳҳо ${"матни дарози тавсиф ".repeat(20)}`,
      allowDownload: true,
    });
    const audioId = reel.reel.audio.id;
    await copyReel(reel, author, { audioId });
    await signIn(page, me.username);
    await call(page, "put", `/audio/${audioId}/save`);
    await call(page, "post", `/reels/${reel.id}/views`);
    const file = await clip(2);
    for (const [language, theme] of [
      ["tg", "LIGHT"],
      ["ru", "DARK"],
      ["en", "LIGHT"],
    ]) {
      const t = messages[language];
      const name = (screen) =>
        `010-AC39-${screen}-${width}-${language}-${theme.toLowerCase()}`;
      await db.profile.update({
        where: { accountId: me.id },
        data: { language, theme },
      });
      await page.goto(`/reels/${reel.id}`);
      await playing(page);
      await expect(
        page.getByRole("button", { name: t.tabs.following }).first(),
      ).toBeVisible();
      expect(await fits(page), name("player")).toBe(true);
      expect(
        await inside(page, "article[aria-current] button, article a"),
      ).toBe(true);
      await shot(page, name("player"));

      for (const [screen, path, text] of [
        ["audio", `/audio/${audioId}`, t.originalAudio],
        ["saved", "/saved/audio", t.audio.savedTitle],
        [
          "history",
          "/settings/history",
          settings[language].sections.history.title,
        ],
      ]) {
        await page.goto(path);
        await expect(
          page.getByRole("heading", { name: text }).last(),
        ).toBeVisible();
        await expect(
          page
            .getByRole("main")
            .getByRole("list")
            .last()
            .getByRole("listitem")
            .first(),
        ).toBeVisible();
        await loaded(page);
        expect(await fits(page), name(screen)).toBe(true);
        expect(await inside(page, "main button, main a"), name(screen)).toBe(
          true,
        );
        await shot(page, name(screen));
      }

      await page.goto("/create/reel");
      const box = page.getByRole("dialog").first();
      await box.locator("input[type=file][accept*=video]").setInputFiles(file);
      for (const step of [t.create.cut, t.create.sound, t.create.details]) {
        await expect(
          box.getByRole("heading", { name: step }).first(),
        ).toBeVisible();
        await page.waitForTimeout(250);
        expect(await inside(page, "[role=dialog] button"), step).toBe(true);
        const { x, width: wide } = await box.boundingBox();
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x + wide).toBeLessThanOrEqual(width + 1);
        const at = [t.create.cut, t.create.sound, t.create.details];
        await shot(page, name(`create${at.indexOf(step) + 1}`));
        if (step !== t.create.details) await box.locator("[data-next]").click();
      }
      await page.keyboard.press("Escape");
      await page.getByRole("button", { name: t.create.discard }).click();
    }
  });

test("[010-AC39] with the keyboard only: tabs, actions, menu; focus is visible, nothing slides with reduced motion", async ({
  browser,
}) => {
  test.setTimeout(60_000);
  const page = await (
    await browser.newContext({
      viewport: { width: 1280, height: 800 },
      reducedMotion: "reduce",
    })
  ).newPage();
  const author = await addAccount("keys");
  const me = await addAccount("typist");
  await addFollow(me, author);
  const first = await publishReel(page, author, { caption: "як" });
  await copyReel(first, author, {
    caption: "ду",
    publishedAt: new Date(Date.now() - 60_000),
  });
  await signIn(page, me.username);
  await page.goto("/reels");
  const focus = async (name) => {
    for (let i = 0; i < 60; i += 1) {
      await page.keyboard.press("Tab");
      const label = await page.evaluate(
        () =>
          document.activeElement?.getAttribute("aria-label") ??
          document.activeElement?.textContent,
      );
      if (label === name) return;
    }
    throw new Error(`Tab does not reach ${name}`);
  };
  await focus("Following");
  await page.keyboard.press("Enter");
  await expect(current(page)).toContainText("як");
  await focus("Like");
  await page.keyboard.press("Space");
  await expect(
    current(page).getByRole("button", { name: "Like", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect
    .poll(() =>
      page.evaluate(
        () => getComputedStyle(document.activeElement).outlineStyle,
      ),
    )
    .not.toBe("none");
  await playing(page);
  await focus("Post options");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem").first()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    current(page).getByRole("button", { name: "Post options" }),
  ).toBeFocused();

  await page.keyboard.press("ArrowDown");
  // Бе ҳаракат: Reel-и навбатӣ дарҳол меистад.
  await page.waitForTimeout(60);
  expect(await page.locator("[data-list]").evaluate((el) => el.scrollTop)).toBe(
    800,
  );
  await expect(current(page)).toContainText("ду");
});
