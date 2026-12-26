import { expect, test } from "@playwright/test";
import messages from "../client/src/features/stories/messages.ts";
import { signIn } from "./helpers.js";
import { addAccount, addFollow, db, publish } from "./people.js";
import { button, loaded, photo } from "./posts.js";
import { addStory, HOUR, share, shot } from "./stories.js";

test.afterAll(() => db.$disconnect());

const POLL = {
  kind: "POLL",
  question: "Кадомаш беҳтар аст, агар рӯзи тӯлонӣ бошад?",
  options: ["Чойи кабуд бо асал", "Қаҳваи сиёҳи талх"],
};

for (const width of [360, 1440])
  test(`[008-AC51] every Story screen fits ${width} px in three languages, light and dark`, async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await page.setViewportSize({ width, height: 800 });
    const me = await addAccount("layout");
    const long = await addAccount("abdurahmon_muhammadjonzoda", {
      profile: { displayName: "Абдураҳмони Муҳаммадҷонзода" },
    });
    const friend = await addAccount("friend");
    for (const other of [long, friend]) await addFollow(me, other);
    await db.closeFriend.create({
      data: { ownerId: me.id, friendId: friend.id },
    });
    const story = await addStory(page, long, {
      elements: [
        { ...POLL, y: 0 },
        { kind: "QUESTION", question: "Чӣ хел шумо?", y: 1 },
      ],
    });
    await publish(page, me, [await photo()], { caption: "пост" });
    const old = await addStory(page, me, { age: 30 * HOUR });
    await addStory(page, me);
    await db.highlight.create({
      data: {
        accountId: me.id,
        name: "Сафари Помир!",
        items: { create: { storyId: old.id } },
      },
    });
    const fits = async (name) => {
      expect(
        await page.evaluate(() =>
          [...document.querySelectorAll("button, h1, h2, h3, p, legend, label")]
            .filter(
              (e) =>
                e.checkVisibility() &&
                !e.closest(
                  "nav, .sr-only, .line-clamp-2, .truncate, .peer ~ label",
                ) &&
                !e.querySelector(".truncate") &&
                e.scrollWidth > e.clientWidth + 1 &&
                getComputedStyle(e).display !== "inline",
            )
            .map((e) => e.textContent)
            .concat(
              document.documentElement.scrollWidth > innerWidth ? "page" : [],
              [...document.querySelectorAll("[role=dialog]")]
                .filter((e) => e.scrollWidth > e.clientWidth)
                .map(() => "dialog"),
              [...document.querySelectorAll("[role=dialog] time")]
                .filter((e) => e.scrollWidth > e.clientWidth)
                .map(() => "time"),
            ),
        ),
        name,
      ).toEqual([]);
      await loaded(page);
      await shot(page, `008-AC51-${name}`);
    };
    for (const [language, theme] of [
      ["tg", "LIGHT"],
      ["ru", "DARK"],
      ["en", "LIGHT"],
    ]) {
      const t = messages[language];
      const at = `${width}-${language}`;
      await db.profile.update({
        where: { accountId: me.id },
        data: { language, theme },
      });
      await signIn(page, me.username);
      await page.goto("/?variant=following");
      const bar = page.getByRole("region", { name: t.bar, exact: true });
      await expect(bar.getByRole("listitem")).toHaveCount(2);
      await fits(`bar-${at}`);

      await page.goto(`/stories/${long.username}/${story.id}`);
      const viewer = page.getByRole("dialog");
      await button(viewer, t.viewer.pause).click();
      if (width === 360) {
        // Дар телефон тамошогар тамоми экранро мегирад.
        const box = await viewer.boundingBox();
        expect([box.x, box.y, box.width, box.height]).toEqual([0, 0, 360, 800]);
        const frame = await viewer.locator("[data-frame]").boundingBox();
        expect(frame.width).toBe(360);
      }
      await fits(`viewer-${at}`);

      await page.goto("/?variant=following");
      await button(bar, t.add).click();
      const composer = page.getByRole("dialog", { name: t.create.title });
      await composer
        .locator("input[type=file]")
        .setInputFiles(await photo(360, 640));
      await button(composer, t.create.POLL).click();
      await composer.getByLabel(t.create.questionOptional).fill(POLL.question);
      for (const [i, option] of POLL.options.entries())
        await composer.getByLabel(t.create.option(i + 1)).fill(option);
      await fits(`element-${at}`);
      await button(composer, t.create.save).click();
      await composer.getByLabel(t.closeFriends).check();
      await fits(`composer-${at}`);

      await page.goto("/settings/close-friends");
      await expect(
        page.getByRole("region", { name: t.friends.members }),
      ).toContainText(friend.username);
      await fits(`friends-${at}`);

      await page.goto("/archive/stories");
      await expect(page.locator("main ul button")).toHaveCount(1);
      await fits(`archive-${at}`);

      await page.goto(`/${me.username}`);
      const row = page.getByRole("region", { name: t.highlight.title });
      await expect(row.getByRole("button")).toHaveCount(2);
      await fits(`profile-${at}`);
      await button(row, t.highlight.new).click();
      const form = page.getByRole("dialog", { name: t.highlight.new });
      await form.getByLabel(t.highlight.name).fill("Pamir");
      await button(form, t.highlight.next).click();
      await form.locator("ul button").first().click();
      await fits(`highlight-${at}`);
    }
  });

test("[008-AC52] with reduced motion and only the keyboard a Story is opened, watched, liked and closed", async ({
  page,
}) => {
  test.setTimeout(40_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  const me = await addAccount("keys");
  const other = await addAccount("author");
  await addFollow(me, other);
  await addStory(page, other, { age: HOUR });
  await addStory(page, other, { elements: [{ ...POLL, y: 0.5 }] });
  await signIn(page, me.username);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?variant=following");
  const item = page.getByRole("button", { name: /^Story by/ }).first();
  await item.focus();
  await page.keyboard.press("Enter");
  const viewer = page.getByRole("dialog");
  await expect(viewer.getByRole("img", { name: "Story 1 of 2" })).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(viewer.getByRole("img", { name: "Story 2 of 2" })).toBeVisible();
  // Фокус дар элемент: вақт меистад, Space овоз медиҳад, на Pause.
  const vote = viewer.getByRole("button", { name: /^Vote/ }).first();
  for (let i = 0; i < 15; i += 1) {
    if (await vote.evaluate((e) => e === document.activeElement)) break;
    await page.keyboard.press("Tab");
  }
  await expect(vote).toBeFocused();
  await expect(vote).not.toHaveCSS("outline-style", "none");
  const before = await share(page);
  await page.waitForTimeout(300);
  expect(await share(page)).toBeCloseTo(before, 2);
  await page.keyboard.press("Space");
  await expect(viewer.locator("[data-option]").first()).toContainText("100%");
  await button(viewer, "Like").focus();
  await page.keyboard.press("Enter");
  await expect(button(viewer, "Like")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(viewer).toHaveCount(0);
  await expect(item).toBeFocused();
});
