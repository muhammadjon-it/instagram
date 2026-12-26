import { expect, test } from "@playwright/test";
import { photo } from "./posts.js";
import {
  addAccount,
  button,
  clip,
  copyReel,
  db,
  film,
  shot,
  signIn,
  world,
} from "./reels.js";

test.describe.configure({ timeout: 90_000 });
test.use({ viewport: { width: 1280, height: 900 } });
test.afterAll(() => db.$disconnect());

const box = (page) => page.getByRole("dialog").first();
const next = (page) => box(page).locator("[data-next]").click();

test("[022-AC1] [022-AC2] [022-AC5] several files become clips with their own speed, and the reel is published", async ({
  page,
}) => {
  const me = await addAccount("clips");
  await signIn(page, me.username);
  await page.goto("/create/reel");
  await page
    .locator("input[type=file][multiple]")
    .setInputFiles([await clip(2), await photo(360, 640, "photo.jpg")]);
  await expect(page.getByText("Clips: 2 of 20, 5.0 s in total")).toBeVisible();
  await box(page)
    .getByRole("button", { name: /^Clip 1/ })
    .click();
  await box(page).getByLabel("Speed").selectOption("2");
  await expect(page.getByText("Clips: 2 of 20, 4.0 s in total")).toBeVisible();
  await button(page, "Move clip 2 up").click();
  await expect(button(page, "Move clip 1 up")).toBeDisabled();
  await shot(page, "022-AC1-clips-1280");
  await next(page);
  await next(page);
  await button(page, "Subtitles").click();
  await button(page, "New line").click();
  await page.getByLabel("Text of subtitle 1").fill("Салом");
  await shot(page, "022-AC5-subtitles-1280");
  await page
    .getByRole("dialog")
    .last()
    .getByRole("button", { name: "Save" })
    .click();
  await next(page);
  await expect(page.getByText("Reel published").first()).toBeVisible({
    timeout: 60_000,
  });
  const reel = await db.post.findFirst({
    where: { authorId: me.id },
    include: { clips: true, edit: true },
  });
  expect(reel.clips).toHaveLength(2);
  expect(reel.edit.subtitles).toHaveLength(1);
});

test("[022-AC2] [022-AC7] [022-AC10] the viewer changes speed, hides subtitles and sees the mini window button", async ({
  browser,
}) => {
  const { reels, page } = await world(browser, 1);
  await db.reelEdit.upsert({
    where: { postId: reels[0].id },
    create: {
      postId: reels[0].id,
      subtitles: [{ startMs: 0, endMs: 60_000, text: "Матни санҷишӣ" }],
    },
    update: {
      subtitles: [{ startMs: 0, endMs: 60_000, text: "Матни санҷишӣ" }],
    },
  });
  await page.goto(`/reels/${reels[0].id}`);
  await expect(page.getByText("Матни санҷишӣ")).toBeVisible();
  // Дар компютер инҳо дар менюи «•••» меистанд, то видео тоза монад.
  const choose = async (name) => {
    await button(page, "Post options").click();
    await page.getByRole("menuitem", { name }).click();
  };
  await choose("Playback speed: 1x");
  await expect.poll(() => film(page).evaluate((v) => v.playbackRate)).toBe(2);
  expect(await film(page).evaluate((v) => v.preservesPitch)).toBe(true);
  await shot(page, "022-AC7-player-1280");
  await choose("Hide subtitles");
  await expect(page.getByText("Матни санҷишӣ")).toBeHidden();
  const supported = await page.evaluate(() => document.pictureInPictureEnabled);
  await button(page, "Post options").click();
  await expect(page.getByRole("menuitem", { name: "Mini window" })).toHaveCount(
    supported ? 1 : 0,
  );
});

test("[022-AC8] [022-AC11] a template opens Create with its slots, a trial reel shows its numbers to the author", async ({
  browser,
}) => {
  const { author, reels, page } = await world(browser, 1);
  await page.goto(`/reels/${reels[0].id}`);
  await button(page, "Post options").first().click();
  await page.getByRole("menuitem", { name: "Use template" }).click();
  await expect(
    page.getByText(`Template by @${author.username}, clips: 1`),
  ).toBeVisible();

  const trial = await copyReel(reels[0], author);
  await db.post.update({ where: { id: trial.id }, data: { trial: true } });
  const own = await (await browser.newContext()).newPage();
  await signIn(own, author.username);
  await own.goto(`/reels/${trial.id}`);
  await expect(own.getByText("Views: 0 · People: 0")).toBeVisible();
  await button(own, "Share with everyone").click();
  await shot(own, "022-AC11-trial-1280");
  await own
    .getByRole("dialog")
    .getByRole("button", { name: "Share with everyone" })
    .click();
  await expect(own.getByText("now visible to everyone")).toBeVisible();
});
