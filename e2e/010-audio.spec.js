import { expect, test } from "@playwright/test";
import {
  button,
  copyReel,
  current,
  db,
  playing,
  shot,
  signIn,
  world,
} from "./reels.js";

test.describe.configure({ timeout: 60_000 });
test.afterAll(() => db.$disconnect());

const usesOf = (page) =>
  page.getByRole("list", { name: "Reels" }).getByRole("listitem");

test("[010-AC16] [010-AC17] [010-AC18] audio page plays, lists its reels, is saved and used; lost audio stays removable", async ({
  browser,
}) => {
  const { author, reader, reels, page } = await world(browser, 1);
  const { id } = reels[0].reel.audio;
  await copyReel(reels[0], reader, { audioId: id, caption: "бо ҳамон садо" });
  await page.goto(`/reels/${reels[0].id}`);
  await playing(page);
  await current(page)
    .getByRole("link", { name: /^Audio page/ })
    .click();
  await expect(page).toHaveURL(`/audio/${id}`);
  await expect(
    page.getByRole("heading", { name: "Original audio" }),
  ).toBeVisible();
  await expect(
    page.getByRole("main").getByRole("link", { name: author.username }).first(),
  ).toBeVisible();
  await expect(usesOf(page)).toHaveCount(2);
  await page.getByRole("button", { name: /^Play / }).click();
  await expect(page.getByRole("button", { name: /^Pause / })).toBeVisible();
  await shot(page, "010-AC16-audio-1280");
  await page.getByRole("button", { name: /^Pause / }).click();
  await expect(page.getByRole("button", { name: /^Play / })).toBeVisible();
  await button(page, "Save audio").click();
  await expect(button(page, "Save audio")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect
    .poll(() =>
      db.savedAudio.count({ where: { accountId: reader.id, audioId: id } }),
    )
    .toBe(1);

  await button(page, "Use audio").click();
  const create = page.getByRole("dialog", { name: "New reel" });
  await expect(create).toContainText(author.username);
  await page.keyboard.press("Escape");
  await expect(create).toHaveCount(0);

  await page.goto("/saved");
  await page.getByRole("link", { name: "Saved audio" }).click();
  await expect(page).toHaveURL("/saved/audio");
  const rows = page
    .getByRole("list", { name: "Saved audio" })
    .getByRole("listitem");
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText(author.username);
  await shot(page, "010-AC17-saved-1280");

  // Reel-и аслӣ дигар дастнорас: садо ҳам, вале онро аз рӯйхат бардоштан мумкин аст.
  await db.post.update({
    where: { id: reels[0].id },
    data: { state: "ARCHIVED" },
  });
  await page.reload();
  await expect(rows).toContainText("This audio is unavailable");
  await expect(rows).not.toContainText(author.username);
  await page.goto(`/audio/${id}`);
  await expect(
    page.getByRole("heading", { name: "This audio is unavailable" }),
  ).toBeVisible();
  await page.goto("/saved/audio");
  await button(rows, "Remove").click();
  await expect(page.getByText("No saved audio yet")).toBeVisible();

  await signIn(page, author.username);
  await page.goto(`/audio/${id}`);
  await expect(
    page.getByRole("heading", { name: "Original audio" }),
  ).toBeVisible();
});
