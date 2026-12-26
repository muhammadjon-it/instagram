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

test("[006-AC19] [006-AC48] one tap saves without folders, open Saved from More, unsave", async ({
  page,
}) => {
  await reader(page);
  await button(page, "Save").click();
  await pressed(page, "Save", "true");
  await expect(button(page, "Collections")).toHaveCount(0);
  await page.reload();
  await pressed(page, "Save", "true");
  await button(page, "More").click();
  await page.getByRole("menuitem", { name: "Saved" }).click();
  await expect(page).toHaveURL("/saved");
  await expect(tile(page)).toBeVisible();
  await expect(button(page, "New collection")).toHaveCount(0);
  await shot(page, "006-saved-1280");
  await tile(page).click();
  await expect(page).toHaveURL(`/p/${postId}`);
  await button(page, "Save").click();
  await pressed(page, "Save", "false");
  await page.goto("/saved");
  await expect(page.getByText("Nothing saved yet")).toBeVisible();
});

test("[006-AC4] failed save and repost keep the old state and the text", async ({
  page,
}) => {
  await reader(page);
  const fail = (path) => page.route(path, (route) => route.abort());
  await fail("**/api/saves");
  await button(page, "Save").click();
  await expect(
    page.locator("[role=status] > p", { hasText: "Couldn't" }),
  ).toBeVisible();
  await pressed(page, "Save", "false");
  await fail("**/api/reposts");
  await button(page, "Repost").click();
  await expect(
    page.locator("[role=status] > p", { hasText: "Couldn't" }).last(),
  ).toBeVisible();
  await pressed(page, "Repost", "false");
  await page.unroute("**/api/reposts");
  await button(page, "Repost").click();
  await pressed(page, "Repost", "true");
  await fail("**/api/reposts");
  await button(page, "Add your thoughts…").click();
  const dialog = page.getByRole("dialog");
  const note = dialog.getByLabel("Note (optional)");
  await note.fill("нигаред");
  await button(dialog, "Save").click();
  await expect(dialog.getByText("Couldn't")).toBeVisible();
  await expect(note).toHaveValue("нигаред");
  await page.keyboard.press("Escape");
  await expect(button(page, "Add your thoughts…")).toBeVisible();
  await page.unroute("**/api/reposts");
  await button(page, "Repost").click();
  await pressed(page, "Repost", "false");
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
  await pressed(page, "Repost", "true");
  await button(page, "Add your thoughts…").click();
  const note = dialog.getByLabel("Note (optional)");
  await expect(note).toBeFocused();
  await note.fill("😀".repeat(61));
  await expect(dialog.getByText("up to 60 characters")).toBeVisible();
  await expect(button(dialog, "Save")).toBeDisabled();
  await note.fill("нигаред");
  await button(dialog, "Add 😍").click();
  await expect(note).toHaveValue("нигаред😍");
  await button(dialog, "Save").click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator("[data-reposts]")).toHaveText("1");
  expect((await reposts())[0].note).toBe("нигаред😍");
  await page.reload();
  const mine = button(page, "Your repost: нигаред😍");
  await mine.click();
  await expect(note).toHaveValue("нигаред😍");
  await button(dialog, "Delete").click();
  await expect(dialog).toHaveCount(0);
  await expect(mine).toHaveCount(0);
  await expect.poll(async () => (await reposts()).length).toBe(0);
  await button(page, "Repost").click();
  await pressed(page, "Repost", "true");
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
