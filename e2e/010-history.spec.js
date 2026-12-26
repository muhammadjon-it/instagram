import { expect, test } from "@playwright/test";
import {
  addAccount,
  button,
  copyReel,
  current,
  db,
  film,
  following,
  playing,
  settled,
  shot,
  signIn,
  world,
} from "./reels.js";

test.describe.configure({ timeout: 60_000 });
test.afterAll(() => db.$disconnect());

const DAY = 86_400_000;
const list = (page) =>
  page.getByRole("list", { name: "Watch history" }).getByRole("listitem");
const day = (ms) => {
  const date = new Date(ms);
  const two = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
};

test("[010-AC33] a view is counted when the video starts, a repeat counts again, the author's own does not", async ({
  browser,
}) => {
  const { author, reader, reels, page } = await world(browser, 2);
  const views = (post, account = reader) =>
    db.postView.count({ where: { postId: post.id, accountId: account.id } });
  await following(page);
  await playing(page);
  await expect.poll(() => views(reels[0])).toBe(1);
  expect(await views(reels[1])).toBe(0);
  await film(page).evaluate((v) => (v.currentTime = v.duration - 0.3));
  await expect.poll(() => views(reels[0])).toBe(2);
  await page.keyboard.press("ArrowDown");
  await settled(page);
  await playing(page);
  await expect.poll(() => views(reels[1])).toBe(1);

  await signIn(page, author.username);
  await page.goto(`/reels/${reels[0].id}`);
  await playing(page);
  await page.waitForTimeout(700);
  expect(await views(reels[0], author)).toBe(0);
});

test("[010-AC34] [010-AC35] watch history: newest first, date and author filters, remove one, clear all", async ({
  browser,
}) => {
  const { author, reader, reels, page } = await world(browser, 2);
  const other = await addAccount("another");
  const third = await copyReel(reels[0], other);
  const now = Date.now();
  await db.postView.createMany({
    data: [
      [reels[0], 5 * DAY],
      [reels[1], 3 * DAY],
      [third, 1000],
    ].map(([post, ago]) => ({
      accountId: reader.id,
      postId: post.id,
      createdAt: new Date(now - ago),
    })),
  });
  await page.goto("/settings");
  await page.getByRole("link", { name: /^Watch history/ }).click();
  await expect(page).toHaveURL("/settings/history");
  await expect(list(page)).toHaveCount(3);
  await expect(list(page).first()).toContainText(other.username);
  await shot(page, "010-AC34-history-1280");

  await page.getByLabel("Author").fill(author.username);
  await expect(list(page)).toHaveCount(2);
  await page.getByLabel("To date").fill(day(now - 4 * DAY));
  await expect(list(page)).toHaveCount(1);
  await page.getByLabel("From date").fill(day(now - 4 * DAY));
  await expect(page.getByText("No reels match this filter")).toBeVisible();
  await button(page, "No filter").click();
  await expect(list(page)).toHaveCount(3);

  await button(page, `Remove reel by @${other.username} from history`).click();
  await expect(list(page)).toHaveCount(2);
  await button(page, "Clear history").click();
  const ask = page.getByRole("dialog", { name: "Clear all history?" });
  await button(ask, "Clear history").click();
  await expect(
    page.getByText("You have not watched anything yet"),
  ).toBeVisible();
  // Омори муаллиф мемонад.
  expect(await db.postView.count({ where: { accountId: reader.id } })).toBe(3);
});

test("[010-AC23] [010-AC38] profile tabs, archive, saved and search show reels and open the player", async ({
  browser,
}) => {
  const { author, reader, reels, page } = await world(browser, 2);
  const word = `санҷиш${Date.now().toString(36)}`;
  await db.post.update({
    where: { id: reels[0].id },
    data: { caption: `${word} якум`, inFeed: false },
  });
  await db.post.update({
    where: { id: reels[1].id },
    data: { caption: `${word} дуюм` },
  });
  await page.goto(`/${author.username}`);
  const tiles = page.getByRole("tabpanel").getByRole("listitem");
  await expect(tiles).toHaveCount(1);
  await page.getByRole("tab", { name: "Reels" }).click();
  await expect(tiles).toHaveCount(2);
  const box = await tiles.first().boundingBox();
  expect(box.width / box.height).toBeCloseTo(9 / 16, 1);
  await shot(page, "010-AC23-profile-1280");

  await db.save.create({
    data: { postId: reels[0].id, accountId: reader.id },
  });
  await page.goto("/saved");
  await page
    .getByRole("main")
    .getByRole("link", { name: new RegExp(author.username) })
    .click();
  await expect(page).toHaveURL(`/reels/${reels[0].id}`);
  await expect(current(page)).toHaveAttribute("data-reel", reels[0].id);

  await page.goto("/explore");
  await page.getByRole("searchbox", { name: "Search" }).fill(word);
  await button(page, "Reels").click();
  const found = page
    .getByRole("main")
    .getByRole("button", { name: new RegExp(word) });
  await expect(found).toHaveCount(2);
  await shot(page, "010-AC38-search-1280");
  await found.first().click();
  await expect(page).toHaveURL(/\/reels\/.+/);
  await playing(page);
});
