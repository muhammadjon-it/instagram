import { expect, test } from "@playwright/test";
import { signIn } from "./helpers.js";
import { addAccount, addFollow, db, publish } from "./people.js";
import { button, cards, photo } from "./posts.js";
import { WEB } from "./slot.js";

const { EVIDENCE } = process.env;
const shot = (page, name) =>
  EVIDENCE && page.screenshot({ path: `${EVIDENCE}/${name}.png` });
test.use({ viewport: { width: 1280, height: 900 } });
test.afterAll(() => db.$disconnect());

let author;
let postId;
test.beforeAll(async ({ browser }) => {
  author = await addAccount("kept");
  const page = await browser.newPage({ baseURL: WEB });
  postId = await publish(page, author, [await photo()], { caption: "салом" });
  await page.close();
});
test.beforeEach(() =>
  db.account.update({
    where: { id: author.id },
    data: { visibility: "PUBLIC" },
  }),
);

const reader = async (page, path = `/p/${postId}`) => {
  const account = await addAccount("keeper");
  await signIn(page, account.username);
  await page.goto(path);
  return account;
};
const savePost = (account) =>
  db.save.create({ data: { postId, accountId: account.id } });
const tile = (page) =>
  page.getByRole("link", { name: `Open the post by @${author.username}` });
const pressed = (page, name, value) =>
  expect(button(page, name)).toHaveAttribute("aria-pressed", value);
const collections = (page) => page.getByRole("list", { name: "Collections" });

test("[006-AC19] [006-AC48] save, open Saved from More, unsave", async ({
  page,
}) => {
  await reader(page);
  await button(page, "Save").click();
  await pressed(page, "Save", "true");
  await page.reload();
  await pressed(page, "Save", "true");
  await button(page, "More").click();
  await page.getByRole("menuitem", { name: "Saved" }).click();
  await expect(page).toHaveURL("/saved");
  await tile(page).click();
  await expect(page).toHaveURL(`/p/${postId}`);
  await button(page, "Save").click();
  await pressed(page, "Save", "false");
  await expect(button(page, "Collections")).toHaveCount(0);
  await page.goto("/saved");
  await expect(page.getByText("Nothing saved yet")).toBeVisible();
});

test("[006-AC4] failed save, repost and collection keep the old state and the text", async ({
  page,
}) => {
  const me = await reader(page);
  const fail = (path) => page.route(path, (route) => route.abort());
  await fail("**/api/saves");
  await button(page, "Save").click();
  await expect(
    page.locator("[role=status] > p", { hasText: "Couldn't" }),
  ).toBeVisible();
  await pressed(page, "Save", "false");
  await fail("**/api/reposts");
  await button(page, "Repost").click();
  const dialog = page.getByRole("dialog");
  const note = dialog.getByLabel("Note (optional)");
  await note.fill("нигаред");
  await button(dialog, "Repost").click();
  await expect(dialog.getByText("Couldn't")).toBeVisible();
  await expect(note).toHaveValue("нигаред");
  await page.keyboard.press("Escape");
  await pressed(page, "Repost", "false");
  await savePost(me);
  await page.goto("/saved");
  await fail("**/api/collections");
  await button(page, "New collection").click();
  const name = dialog.getByLabel("Collection name");
  await name.fill("Сафар");
  await button(dialog, "Create").click();
  await expect(dialog.getByText("Couldn't")).toBeVisible();
  await expect(name).toHaveValue("Сафар");
});

test("[006-AC20] Saved shows a Skeleton, then an error with Retry", async ({
  page,
}) => {
  let answer;
  await page.route("**/api/saves?*", async (route) => {
    await new Promise((resolve) => (answer = resolve));
    await route.fulfill({
      status: 403,
      json: { messageKey: "errors.forbidden" },
    });
  });
  const me = await reader(page, "/saved");
  await savePost(me);
  await expect(page.locator(".aspect-3\\/4").first()).toBeVisible();
  await expect(tile(page)).toHaveCount(0);
  await expect.poll(() => typeof answer).toBe("function");
  answer();
  await expect(button(page, "Try again")).toBeVisible();
  await page.unroute("**/api/saves?*");
  await button(page, "Try again").click();
  await expect(tile(page)).toBeVisible();
});

test("[006-AC21] [006-AC22] [006-AC23] collections: name rules, add, remove, rename, delete", async ({
  page,
}) => {
  await reader(page);
  await button(page, "Save").click();
  await button(page, "Collections").click();
  const dialog = page.getByRole("dialog");
  await button(dialog, "New collection").click();
  await button(dialog, "Create").click();
  await expect(dialog.getByText("Write a name")).toBeVisible();
  await dialog.getByLabel("Collection name").fill("я".repeat(51));
  await expect(dialog.getByText("up to 50 characters")).toBeVisible();
  await dialog.getByLabel("Collection name").fill("Сафар");
  await button(dialog, "Create").click();
  const toggle = dialog.getByRole("switch", { name: "Сафар" });
  await expect(toggle).toBeChecked();
  await page.goto("/saved");
  await expect(collections(page)).toContainText("Posts: 1");
  await shot(page, "006-saved-1280");
  await collections(page).getByText("Сафар").click();
  await expect(tile(page)).toBeVisible();

  const choose = async (item) => {
    await button(page, "Collection options").click();
    await page.getByRole("menuitem", { name: item }).click();
  };
  await choose("Rename");
  await dialog.getByLabel("Collection name").fill("Тобистон");
  await button(dialog, "Done").click();
  await expect(page.getByRole("heading", { name: "Тобистон" })).toBeVisible();

  await page.goto(`/p/${postId}`);
  await button(page, "Collections").click();
  const renamed = dialog.getByRole("switch", { name: "Тобистон" });
  await renamed.click();
  await expect(renamed).not.toBeChecked();
  await page.goto("/saved");
  await expect(collections(page)).toContainText("Posts: 0");
  await expect(tile(page)).toBeVisible();

  await collections(page).getByText("Тобистон").click();
  await expect(page.getByText("No posts in this collection")).toBeVisible();
  await choose("Delete collection");
  await button(dialog, "Cancel").click();
  await choose("Delete collection");
  await button(dialog, "Delete").click();
  await expect(page).toHaveURL("/saved");
  await expect(collections(page)).toHaveCount(0);
  await expect(tile(page)).toBeVisible();
});

test("[006-AC43] a lost post shows only a message and can be removed", async ({
  page,
}) => {
  const me = await reader(page);
  await savePost(me);
  await db.account.update({
    where: { id: author.id },
    data: { visibility: "PRIVATE" },
  });
  await page.goto("/saved");
  await expect(page.getByText("This post is unavailable")).toBeVisible();
  await expect(tile(page)).toHaveCount(0);
  await button(page, "Remove").click();
  await expect(page.getByText("Nothing saved yet")).toBeVisible();
});

test("[006-AC25] [006-AC26] repost with a note and cancel", async ({
  page,
}) => {
  const me = await reader(page);
  const dialog = page.getByRole("dialog");
  const reposts = () =>
    db.repost.findMany({ where: { postId, accountId: me.id } });
  await button(page, "Repost").click();
  await dialog.getByLabel("Note (optional)").fill("😀".repeat(61));
  await expect(dialog.getByText("up to 60 characters")).toBeVisible();
  await expect(button(dialog, "Repost")).toBeDisabled();
  await dialog.getByLabel("Note (optional)").fill("нигаред");
  await button(dialog, "Repost").click();
  await expect(dialog).toHaveCount(0);
  await pressed(page, "Repost", "true");
  await expect(page.locator("[data-reposts]")).toHaveText("1");
  expect((await reposts())[0].note).toBe("нигаред");
  await page.reload();
  await button(page, "Repost").click();
  await pressed(page, "Repost", "false");
  await expect(page.locator("[data-reposts]")).toHaveCount(0);
  expect(await reposts()).toHaveLength(0);
});

test("[006-AC27] a private author's post has no Repost button", async ({
  page,
}) => {
  const me = await reader(page);
  await addFollow(me, author);
  await expect(button(page, "Repost")).toBeVisible();
  await db.account.update({
    where: { id: author.id },
    data: { visibility: "PRIVATE" },
  });
  await page.reload();
  await expect(cards(page)).toBeVisible();
  await expect(button(page, "Save")).toBeVisible();
  await expect(button(page, "Repost")).toHaveCount(0);
});
