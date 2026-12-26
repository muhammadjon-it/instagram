import { expect, test } from "@playwright/test";
import { signIn } from "./helpers.js";
import { addAccount, addFollow, db, publish } from "./people.js";
import { button, cards, photo } from "./posts.js";
import { WEB } from "./slot.js";

test.use({ viewport: { width: 1280, height: 900 } });
test.afterAll(() => db.$disconnect());

test("[006-AC1] [006-AC7] two accounts: like, comment, answer, save, repost, archive and back", async ({
  page: author,
  browser,
}) => {
  test.setTimeout(60_000);
  const writer = await addAccount("writer");
  const fan = await addAccount("fan");
  await addFollow(fan, writer);
  const postId = await publish(author, writer, [await photo()], {
    caption: "роҳи пурра",
  });
  const context = await browser.newContext({
    baseURL: WEB,
    viewport: { width: 1280, height: 900 },
  });
  const reader = await context.newPage();
  await signIn(reader, fan.username);
  const comment = async (page, text) => {
    const field = page.getByRole("textbox");
    await field.fill(text);
    await button(page, "Post").click();
    // Майдон танҳо баъди ҷавоби сервер холӣ мешавад.
    await expect(field).toHaveValue("");
    await expect(page.getByText(text)).toBeVisible();
  };

  await reader.goto("/?variant=following");
  await button(cards(reader), "Like").click();
  await expect(button(reader, "1 like")).toBeVisible();
  await reader.goto(`/p/${postId}`);
  await comment(reader, "Чӣ хел зебо!");
  await button(reader, "Save").click();
  await expect(button(reader, "Save")).toHaveAttribute("aria-pressed", "true");
  await button(reader, "Repost").click();
  await expect(button(reader, "Add your thoughts…")).toBeVisible();
  await expect(reader.getByRole("dialog")).toHaveCount(0);

  await author.goto(`/p/${postId}`);
  await expect(button(author, "1 like")).toBeVisible();
  await expect(author.locator("[data-reposts]")).toHaveText("1");
  await expect(author.getByText("Чӣ хел зебо!")).toBeVisible();
  await button(author, "Reply").first().click();
  const field = author.getByRole("textbox");
  await field.press("End");
  await field.pressSequentially("ташаккур");
  await button(author, "Post").click();
  await expect(field).toHaveValue("");
  await expect(author.getByText("ташаккур")).toBeVisible();
  await reader.reload();
  await expect(reader.getByText("Чӣ хел зебо!")).toBeVisible();
  expect(await db.comment.count({ where: { postId } })).toBe(2);

  const choose = async (name) => {
    await button(author, "Post options").click();
    await author.getByRole("menuitem", { name, exact: true }).click();
  };
  await choose("Archive");
  await expect(author.getByText("only you can see it")).toBeVisible();
  await reader.goto("/saved");
  await expect(reader.getByText("This post is unavailable")).toBeVisible();
  await choose("Restore");
  await expect(button(author, "1 like")).toBeVisible();
  await reader.goto(`/p/${postId}`);
  await expect(button(reader, "1 like")).toBeVisible();
  await expect(button(reader, "Save")).toHaveAttribute("aria-pressed", "true");
  await context.close();
});
