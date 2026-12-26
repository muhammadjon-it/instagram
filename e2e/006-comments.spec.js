import { expect, test } from "@playwright/test";
import { signIn } from "./helpers.js";
import { addAccount, addFollow, db, publish } from "./people.js";
import { button, cards, photo } from "./posts.js";
import { WEB } from "./slot.js";

test.use({ viewport: { width: 1280, height: 900 } });
test.afterAll(() => db.$disconnect());

let author;
let postId;
test.beforeAll(async ({ browser }) => {
  author = await addAccount("commented");
  const page = await browser.newPage({ baseURL: WEB });
  postId = await publish(page, author, [await photo()], { caption: "салом" });
  await page.close();
});
test.beforeEach(async () => {
  await db.comment.deleteMany({ where: { postId } });
  await db.post.update({
    where: { id: postId },
    data: { commentsOff: false },
  });
});

const { EVIDENCE } = process.env;
const shot = (page, name) =>
  EVIDENCE && page.screenshot({ path: `${EVIDENCE}/${name}.png` });
const visit = async (page, account, path = `/p/${postId}`) => {
  await signIn(page, account.username);
  await page.goto(path);
};
const reader = async (page, path) => {
  const account = await addAccount("writer");
  await addFollow(account, author);
  await visit(page, account, path);
  return account;
};
const add = (account, body, data = {}) =>
  db.comment.create({
    data: { postId, authorId: account.id, body, ...data },
  });
const field = (scope) => scope.getByRole("textbox", { name: "Add a comment" });
const send = async (scope, text) => {
  await field(scope).fill(text);
  await button(scope, "Post").click();
};
// Танҳо худи шарҳ, бе ҷавобҳояш.
const row = (scope, text) =>
  scope.locator("[data-comment] > div:first-child", { hasText: text });
const menu = async (page, scope, text, item) => {
  await row(scope, text)
    .getByRole("button", { name: /^Options/ })
    .click();
  await page.getByRole("menuitem", { name: item, exact: true }).click();
};
const count = () => db.comment.count({ where: { postId } });

test("[006-AC6] dialog from the feed, inline on the post page, sheet on the phone, pinned then newest first", async ({
  page,
}) => {
  const at = (minutes) => new Date(Date.now() - minutes * 60_000);
  await add(author, "кӯҳна", { createdAt: at(9), pinnedAt: new Date() });
  await add(author, "миёна", { createdAt: at(5) });
  await add(author, "нав", { createdAt: at(1) });
  const order = [/кӯҳна/, /миёна/, /нав/];
  const newest = [order[0], order[2], order[1]];
  await reader(page, "/?variant=following");
  await button(cards(page).first(), "View all comments (3)").click();
  const dialog = page.getByRole("dialog", { name: "Comments" });
  await expect(dialog.locator("[data-comment]")).toHaveText(newest);
  await shot(page, "006-comments-feed-1280");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);

  await page.goto(`/p/${postId}`);
  await expect(page.locator("[data-comment]")).toHaveText(newest);
  await button(page, "Comments").click();
  await expect(field(page)).toBeFocused();
  await expect(dialog).toHaveCount(0);

  await page.setViewportSize({ width: 360, height: 740 });
  await expect(page.locator("[data-comment]")).toHaveCount(0);
  await button(cards(page), "Comments").click();
  await expect(dialog.locator("[data-comment]")).toHaveText(newest);
  await shot(page, "006-comments-360");
  const box = await dialog.boundingBox();
  expect(Math.round(box.y + box.height)).toBe(740);
});

test("[006-AC7] [006-AC14] first comment: text, link, time and count stay after reload", async ({
  page,
}) => {
  const me = await reader(page);
  await expect(page.getByText("No comments yet")).toBeVisible();
  await send(page, `<b>Салом</b> 👋\n@${author.username}`);
  const comment = row(page, "<b>Салом</b> 👋");
  await expect(comment).toContainText(me.username);
  await expect(comment.locator("time")).toHaveText("now");
  await expect(field(page)).toHaveValue("");
  await page.reload();
  await expect(comment).toBeVisible();
  await expect(comment.locator("b")).toHaveCount(0);
  await comment.getByRole("link", { name: `@${author.username}` }).click();
  await expect(page).toHaveURL(`/${author.username}`);
  await page.goto("/?variant=following");
  await expect(
    button(cards(page).first(), "View all comments (1)"),
  ).toBeVisible();
});

test("[006-AC8] an empty comment cannot be sent, a long one shows the limit", async ({
  page,
}) => {
  await reader(page);
  await expect(button(page, "Post")).toBeDisabled();
  await field(page).fill(" \n ");
  await expect(button(page, "Post")).toBeDisabled();
  await field(page).fill("😀".repeat(2201));
  await expect(page.getByText("up to 2200 characters, now 2201")).toBeVisible();
  await expect(button(page, "Post")).toBeDisabled();
  await field(page).fill("😀".repeat(2200));
  await expect(button(page, "Post")).toBeEnabled();
});

test("[006-AC4] [006-AC9] a failed comment keeps its text, a lost answer gives no double", async ({
  page,
}) => {
  await reader(page);
  await expect(page.getByText("No comments yet")).toBeVisible();
  await page.context().setOffline(true);
  await send(page, "бе интернет");
  await expect(page.locator("form").getByRole("alert")).toBeVisible();
  await expect(field(page)).toHaveValue("бе интернет");
  await page.context().setOffline(false);
  // Сервер шарҳро қабул мекунад, вале ҷавоб гум мешавад.
  let lost = 0;
  await page.route("**/api/comments", async (route) => {
    await route.fetch();
    lost += 1;
    await route.abort();
  });
  await button(page, "Post").click();
  await expect.poll(() => lost).toBe(1);
  await expect(button(page, "Post")).toBeEnabled();
  await page.unroute("**/api/comments");
  await button(page, "Post").click();
  await expect(row(page, "бе интернет")).toHaveCount(1);
  expect(await count()).toBe(1);
});

test("[006-AC10] [006-AC11] a reply opens under its comment and can be closed", async ({
  page,
}) => {
  const root = await add(author, "асосӣ");
  const guest = await addAccount("guest");
  await add(guest, "якум", { parentId: root.id });
  await reader(page);
  await expect(row(page, "якум")).toHaveCount(0);
  await button(page, "View replies (1)").click();
  await button(row(page, "якум"), "Reply").click();
  await expect(field(page)).toBeFocused();
  await expect(field(page)).toHaveValue(`@${guest.username} `);
  await page.keyboard.type("дуюм");
  await button(page, "Post").click();
  const replies = page.locator("[data-comment] [data-comment]");
  await expect(replies).toHaveText([/якум/, /дуюм/]);
  await shot(page, "006-replies-1280");
  await expect(page.locator("ul > [data-comment]")).toHaveCount(3);
  await button(page, "Hide replies").click();
  await expect(replies).toHaveCount(0);
  await expect(button(page, "View replies (2)")).toBeVisible();
});

test("[006-AC12] like of a comment stays after reload", async ({ page }) => {
  await add(author, "асосӣ");
  await reader(page);
  const like = row(page, "асосӣ").getByRole("button", { name: /^Like/ });
  await like.click();
  await expect(row(page, "асосӣ")).toContainText("1 like");
  await expect
    .poll(() =>
      db.commentLike.count({
        where: { comment: { postId } },
      }),
    )
    .toBe(1);
  await page.reload();
  await expect(like).toHaveAttribute("aria-pressed", "true");
  await like.click();
  await expect(row(page, "асосӣ")).not.toContainText("1 like");
});

test("[006-AC13] deleting asks first, a failure keeps the comment", async ({
  page,
}) => {
  const me = await reader(page);
  await add(author, "бегона");
  const root = await add(me, "аз ман");
  await add(author, "ҷавоб", { parentId: root.id });
  await page.reload();
  await expect(
    row(page, "бегона").getByRole("button", { name: /^Options/ }),
  ).toHaveCount(0);
  const dialog = page.getByRole("dialog");
  await menu(page, page, "аз ман", "Delete");
  await button(dialog, "Cancel").click();
  await expect(row(page, "аз ман")).toBeVisible();
  await page.route("**/api/comments/*", (route) => route.abort());
  await menu(page, page, "аз ман", "Delete");
  await button(dialog, "Delete").click();
  await expect(page.getByText("Couldn't connect").first()).toBeVisible();
  await expect(row(page, "аз ман")).toBeVisible();
  await page.unroute("**/api/comments/*");
  await menu(page, page, "аз ман", "Delete");
  await button(dialog, "Delete").click();
  await expect(row(page, "аз ман")).toHaveCount(0);
  expect(await count()).toBe(1);
});

test("[006-AC14] comments show a Skeleton, then an error with Retry", async ({
  page,
}) => {
  await add(author, "асосӣ");
  let answer;
  await page.route("**/api/comments?*", async (route) => {
    await new Promise((resolve) => (answer = resolve));
    await route.fulfill({
      status: 403,
      json: { messageKey: "errors.forbidden" },
    });
  });
  await reader(page);
  await expect(page.locator("[data-skeleton]")).toBeVisible();
  answer();
  await expect(button(page, "Try again")).toBeVisible();
  await page.unroute("**/api/comments?*");
  await button(page, "Try again").click();
  await expect(row(page, "асосӣ")).toBeVisible();
});

test("[006-AC7] [006-AC8] Enter sends, Shift+Enter makes a new line, an empty text is not sent", async ({
  page,
}) => {
  await reader(page);
  await field(page).fill("  ");
  await field(page).press("Enter");
  await expect(field(page)).toHaveValue("  ");
  await field(page).fill("якум");
  await field(page).press("Shift+Enter");
  await field(page).pressSequentially("дуюм");
  await expect(field(page)).toHaveValue("якум\nдуюм");
  await field(page).press("Enter");
  await expect(row(page, "дуюм")).toBeVisible();
  await expect(field(page)).toHaveValue("");
  expect(await count()).toBe(1);
});

test("[006-AC15] the author pins up to three comments", async ({ page }) => {
  const at = (minutes) => new Date(Date.now() - minutes * 60_000);
  for (const [i, text] of ["як", "ду", "се", "чор"].entries())
    await add(author, text, { createdAt: at(10 - i) });
  await visit(page, author);
  const first = page.locator("[data-comment]").first();
  for (const text of ["як", "ду", "се"]) {
    await menu(page, page, text, "Pin");
    await expect(first).toContainText(text);
    await expect(first).toContainText("Pinned");
  }
  await menu(page, page, "чор", "Pin");
  await expect(page.getByText("You can pin up to 3 comments")).toBeVisible();
  await menu(page, page, "як", "Unpin");
  await expect(page.locator("[data-comment]")).toHaveText([
    /се/,
    /ду/,
    /чор/,
    /як/,
  ]);
});

test("[006-AC16] [006-AC17] comments off hides them for everybody, on returns them", async ({
  page,
}) => {
  await add(author, "асосӣ", { pinnedAt: new Date() });
  const choose = async (name) => {
    await button(page, "Post options").click();
    await page.getByRole("menuitem", { name }).click();
  };
  const closed = page.getByText("Comments are turned off");
  await visit(page, author);
  await expect(row(page, "асосӣ")).toBeVisible();
  await choose("Turn off comments");
  await expect(closed).toBeVisible();
  await expect(field(page)).toHaveCount(0);
  await reader(page);
  await expect(closed).toBeVisible();
  await expect(row(page, "асосӣ")).toHaveCount(0);
  await visit(page, author);
  await choose("Turn on comments");
  await expect(row(page, "асосӣ")).toContainText("Pinned");
});

test("[006-AC18] a restricted person's comment waits for the author", async ({
  page,
}) => {
  const root = await add(author, "асосӣ");
  const limited = await reader(page);
  await db.restriction.create({
    data: { ownerId: author.id, targetId: limited.id, restricted: true },
  });
  await send(page, "шарҳи нав");
  await expect(row(page, "шарҳи нав")).toBeVisible();
  await expect(page.getByText(/waiting/i)).toHaveCount(0);
  await add(limited, "ҷавоби нав", { parentId: root.id, state: "PENDING" });
  await reader(page);
  await expect(row(page, "асосӣ")).toBeVisible();
  await expect(row(page, "шарҳи нав")).toHaveCount(0);
  await visit(page, author);
  await expect(row(page, "шарҳи нав")).toContainText(
    "Waiting for your approval",
  );
  await button(row(page, "шарҳи нав"), "Approve").click();
  await expect(page.getByText("Waiting for your approval")).toHaveCount(0);
  await button(page, "View replies (1)").click();
  await menu(page, page, "ҷавоби нав", "Delete");
  await button(page.getByRole("dialog"), "Delete").click();
  await expect(row(page, "ҷавоби нав")).toHaveCount(0);
  await reader(page);
  await expect(row(page, "шарҳи нав")).toBeVisible();
});
