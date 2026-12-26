import { expect, test } from "@playwright/test";
import { signIn } from "./helpers.js";
import { addAccount, addFollow, db } from "./people.js";
import { button, photo } from "./posts.js";
import { bar, HOUR, position, toast, viewer } from "./stories.js";

test.use({ viewport: { width: 1280, height: 900 } });
test.afterAll(() => db.$disconnect());

// Ду ҳисоб тамоми роҳро мегузаранд: нашр, тамошо, ҷавоб, натиҷа, 24 соат, Archive, Highlight.
test("[008-AC1] [008-AC32] [008-AC42] two accounts walk the whole path of a Story", async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000);
  const author = await addAccount("author");
  const fan = await addAccount("fan");
  await addFollow(fan, author);
  await signIn(page, author.username);
  const context = await browser.newContext();
  const guest = await context.newPage();
  await signIn(guest, fan.username);

  await page.goto("/?variant=following");
  await button(bar(page), "New story").click();
  const composer = page.getByRole("dialog", { name: "New story" });
  await composer
    .locator("input[type=file]")
    .setInputFiles(await photo(360, 640));
  await button(composer, "Question").click();
  await composer
    .getByRole("textbox", { name: "Question", exact: true })
    .fill("Where next?");
  await button(composer, "Done").click();
  await button(composer, "Publish").click();
  await expect(toast(page, "Story published")).toBeVisible({ timeout: 15000 });

  await guest.goto("/?variant=following");
  const item = bar(guest).getByRole("button", {
    name: `Story by ${author.username}: new`,
  });
  await item.click();
  await viewer(guest).getByLabel("Write an answer").fill("Khorog");
  await guest.keyboard.press("Enter");
  await expect(viewer(guest)).toContainText("Answer sent");
  await button(viewer(guest), "Like").click();
  await expect
    .poll(() => db.notification.count({ where: { recipientId: author.id } }))
    .toBe(1);

  await page.reload();
  await bar(page)
    .getByRole("button", { name: /^Your story/ })
    .click();
  await button(viewer(page), "Viewers: 1").click();
  await button(
    page.getByRole("dialog", { name: "Viewers" }),
    "Answers",
  ).click();
  await expect(page.getByRole("dialog", { name: "Answers" })).toContainText(
    "Khorog",
  );

  // 24 соат гузашт.
  const story = await db.story.findFirst({ where: { authorId: author.id } });
  await db.story.update({
    where: { id: story.id },
    data: {
      publishedAt: new Date(Date.now() - 25 * HOUR),
      expiresAt: new Date(Date.now() - HOUR),
    },
  });
  await guest.goto("/?variant=following");
  await expect(bar(guest).getByRole("listitem")).toHaveCount(1);
  const file = `/api/media/${story.mediaId}`;
  expect((await guest.request.get(file)).status()).toBe(403);
  await page.goto("/archive/stories");
  await page.getByRole("button", { name: /^Open story from/ }).click();
  await expect(position(page, 1, 1)).toBeVisible();
  await button(viewer(page), "Story options").click();
  await page.getByRole("menuitem", { name: "Add to highlight" }).click();
  await button(
    page.getByRole("dialog", { name: "Add to highlight" }),
    "New highlight",
  ).click();
  const form = page.getByRole("dialog", { name: "New highlight" });
  await form.getByLabel("Name").fill("Pamir");
  await button(form, "Next").click();
  await button(form, "Save").click();
  await expect(toast(page, "Highlight saved")).toBeVisible();

  await guest.goto(`/${author.username}`);
  await button(guest, "Open highlight “Pamir”").click();
  await expect(
    guest.getByRole("dialog", { name: "Stories: Pamir" }),
  ).toContainText("Where next?");
  expect((await guest.request.get(file)).status()).toBe(200);
  await context.close();
});
