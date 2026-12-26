import { expect, test } from "@playwright/test";
import { signIn } from "./helpers.js";
import { addAccount, addFollow, db, publish } from "./people.js";
import { button, cards, fill, photo } from "./posts.js";
import { WEB } from "./slot.js";

const { EVIDENCE } = process.env;
const shot = (page, name) =>
  EVIDENCE && page.screenshot({ path: `${EVIDENCE}/${name}.png` });
test.use({ viewport: { width: 1280, height: 900 } });
test.afterAll(() => db.$disconnect());

const setup = async (page) => {
  const author = await addAccount("menu", {
    profile: { displayName: "Муаллиф" },
    createdAt: new Date("2025-03-17"),
  });
  const postId = await publish(page, author, [await photo()], {
    caption: "аввал",
  });
  return { author, postId };
};
const reader = async (page, author, path = "/?variant=following") => {
  const account = await addAccount("reader");
  await addFollow(account, author);
  await signIn(page, account.username);
  await page.goto(path);
  return account;
};
const openMenu = (scope) => button(scope, "Post options").first().click();
const item = (page, name) => page.getByRole("menuitem", { name, exact: true });
const choose = async (page, name) => {
  await openMenu(page);
  await item(page, name).click();
};
const toast = (page, text) =>
  page.locator("[role=status] > p", { hasText: text });

test("[006-AC30] menu of another person's post in the feed and on its page", async ({
  page,
}) => {
  const { author, postId } = await setup(page);
  await reader(page, author);
  await openMenu(page);
  const all = [
    "Report",
    "Interested",
    "Not interested",
    "Don't suggest this account",
    "Unfollow",
    "Add to favorites",
    "Mute this account's posts",
    "Hide",
    "Go to post",
    "Add to story",
    "Share",
    "Copy link",
    "About this account",
    "Cancel",
  ];
  await expect(page.getByRole("menuitem")).toHaveText(all);
  await shot(page, "006-menu-1280");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menuitem")).toHaveCount(0);
  await expect(button(page, "Post options")).toBeFocused();
  await choose(page, "Cancel");
  await expect(cards(page)).toHaveCount(1);
  await choose(page, "Go to post");
  await expect(page).toHaveURL(`/p/${postId}`);
  await openMenu(page);
  await expect(page.getByRole("menuitem")).toHaveText(
    all.filter((name) => name !== "Go to post"),
  );
  await signIn(page, (await addAccount("stranger")).username);
  await page.goto(`/p/${postId}`);
  await openMenu(page);
  await expect(item(page, "Report")).toBeVisible();
  await expect(item(page, "Unfollow")).toHaveCount(0);
});

test("[006-AC31] report a post and a comment, a failure lets try again", async ({
  page,
}) => {
  const { author, postId } = await setup(page);
  const { id: commentId } = await db.comment.create({
    data: { postId, authorId: author.id, body: "бад" },
  });
  const me = await reader(page, author, `/p/${postId}`);
  const dialog = page.getByRole("dialog");
  await page.route("**/api/reports", (route) => route.abort());
  await choose(page, "Report");
  await expect(dialog.getByRole("listitem")).toHaveCount(0);
  await button(dialog, "Spam").click();
  await expect(toast(page, "Couldn't")).toBeVisible();
  await page.unroute("**/api/reports");
  await button(dialog, "Spam").click();
  await expect(toast(page, "your report was received")).toBeVisible();
  await expect(dialog).toHaveCount(0);
  await button(page, `Options for the comment by @${author.username}`).click();
  await item(page, "Report").click();
  await button(dialog, "Violence").click();
  await expect(dialog).toHaveCount(0);
  const rows = await db.report.findMany({
    where: { reporterId: me.id },
    orderBy: { createdAt: "asc" },
  });
  expect(rows.map((r) => [r.kind, r.targetId, r.reason])).toEqual([
    ["POST", postId, "SPAM"],
    ["COMMENT", commentId, "VIOLENCE"],
  ]);
});

test("[006-AC32] hide with undo, after reload the post is only at its link", async ({
  page,
}) => {
  const { author, postId } = await setup(page);
  await reader(page, author);
  const note = page.getByText("The post is hidden from your feed");
  await choose(page, "Hide");
  await expect(note).toBeVisible();
  await expect(cards(page)).toHaveCount(0);
  await button(page, "Undo").click();
  await expect(cards(page)).toHaveCount(1);
  await choose(page, "Hide");
  await expect(note).toBeVisible();
  await page.reload();
  await expect(page.getByText("No posts yet")).toBeVisible();
  await page.goto(`/p/${postId}`);
  await expect(cards(page)).toHaveCount(1);
});

test("[006-AC33] unfollow takes the posts away, a failure keeps them", async ({
  page,
}) => {
  const { author, postId } = await setup(page);
  await fill(author, postId, 2);
  const me = await reader(page, author);
  await expect(cards(page)).toHaveCount(3);
  await page.route("**/api/follows/*", (route) => route.abort());
  await choose(page, "Unfollow");
  await expect(toast(page, "Couldn't")).toBeVisible();
  await expect(cards(page)).toHaveCount(3);
  await page.unroute("**/api/follows/*");
  await choose(page, "Unfollow");
  await expect(cards(page)).toHaveCount(0);
  expect(await db.follow.count({ where: { followerId: me.id } })).toBe(0);
});

test("[006-AC34] about an account: name, full name, month and year", async ({
  page,
}) => {
  const { author } = await setup(page);
  await reader(page, author);
  await choose(page, "About this account");
  const dialog = page.getByRole("dialog", { name: "About this account" });
  await expect(dialog).toContainText(author.username);
  await expect(dialog).toContainText("Муаллиф");
  await expect(dialog).toContainText("Joined: March 2025");
  await expect(dialog).not.toContainText("@example.test");
});

test("[006-AC35] mute keeps the follow, undo returns the posts", async ({
  page,
}) => {
  const { author, postId } = await setup(page);
  const me = await reader(page, author);
  await choose(page, "Mute this account's posts");
  await expect(cards(page)).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("No posts yet")).toBeVisible();
  expect(await db.follow.count({ where: { followerId: me.id } })).toBe(1);
  await page.goto(`/p/${postId}`);
  await choose(page, "Unmute this account's posts");
  await expect
    .poll(() =>
      db.restriction.count({
        where: { ownerId: me.id, mutedPosts: true },
      }),
    )
    .toBe(0);
  await page.goto("/?variant=following");
  await expect(cards(page)).toHaveCount(1);
});

test("[006-AC41] copy link, and a field when the browser refuses", async ({
  page,
  context,
}) => {
  const { author, postId } = await setup(page);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await reader(page, author);
  const url = `${WEB}/p/${postId}`;
  await choose(page, "Copy link");
  await expect(toast(page, "Link copied")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(url);
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error("no"));
  });
  await choose(page, "Copy link");
  await expect(page.getByRole("dialog").getByRole("textbox")).toHaveValue(url);
});

test("[006-AC36] [006-AC39] own menu: items, hide and show the like count", async ({
  page,
}) => {
  const { author, postId } = await setup(page);
  const fan = await addAccount("fan");
  await db.like.create({ data: { postId, accountId: fan.id } });
  await page.goto(`/p/${postId}`);
  await openMenu(page);
  await expect(page.getByRole("menuitem")).toHaveText([
    "Delete",
    "Edit",
    "Add to story",
    "Share",
    "Copy link",
    "Pin to profile",
    "Hide like count",
    "Turn off comments",
    "Archive",
    "Cancel",
  ]);
  await item(page, "Hide like count").click();
  await openMenu(page);
  await expect(item(page, "Show like count")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(button(page, "1 like")).toBeVisible();
  await signIn(page, fan.username);
  await page.goto(`/p/${postId}`);
  await expect(button(page, "Like")).toBeVisible();
  await expect(page.getByText("1 like")).toHaveCount(0);
  await signIn(page, author.username);
  await page.goto(`/p/${postId}`);
  await choose(page, "Show like count");
  await openMenu(page);
  await expect(item(page, "Hide like count")).toBeVisible();
  await signIn(page, fan.username);
  await page.goto(`/p/${postId}`);
  await expect(button(page, "1 like")).toBeVisible();
});

test("[006-AC37] [006-AC38] [006-AC48] archive from the menu, restore from the Archive page", async ({
  page,
}) => {
  const { author, postId } = await setup(page);
  const fan = await addAccount("fan");
  await db.like.create({ data: { postId, accountId: fan.id } });
  await page.goto(`/p/${postId}`);
  await choose(page, "Archive");
  await expect(page.getByText("only you can see it")).toBeVisible();
  await expect(button(page, "Like")).toHaveCount(0);
  await openMenu(page);
  await expect(page.getByRole("menuitem")).toHaveText([
    "Delete",
    "Restore",
    "Cancel",
  ]);
  await page.keyboard.press("Escape");
  await signIn(page, fan.username);
  await page.goto(`/p/${postId}`);
  await expect(page.getByText("This post isn't available")).toBeVisible();
  await page.goto("/archive");
  await expect(page.getByText("The archive is empty")).toBeVisible();

  await signIn(page, author.username);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(`/${author.username}`);
  await button(page, "More").click();
  await item(page, "Archive").click();
  await expect(page).toHaveURL("/archive");
  await page.getByRole("link", { name: /^Open the post/ }).click();
  await choose(page, "Restore");
  await expect(button(page, "1 like")).toBeVisible();
  await page.goto("/archive");
  await expect(page.getByText("The archive is empty")).toBeVisible();
});

test("[006-AC37] the Archive page shows a Skeleton, then an error with Retry", async ({
  page,
}) => {
  const me = await addAccount("archivist");
  await signIn(page, me.username);
  let answer;
  await page.route("**/api/posts/archived?*", async (route) => {
    await new Promise((resolve) => (answer = resolve));
    await route.fulfill({
      status: 403,
      json: { messageKey: "errors.forbidden" },
    });
  });
  await page.goto("/archive");
  await expect(page.locator(".aspect-3\\/4").first()).toBeVisible();
  await expect.poll(() => typeof answer).toBe("function");
  answer();
  await expect(button(page, "Try again")).toBeVisible();
  await page.unroute("**/api/posts/archived?*");
  await button(page, "Try again").click();
  await expect(page.getByText("The archive is empty")).toBeVisible();
});

test("[006-AC40] pin from the menu, a fourth post is refused", async ({
  page,
}) => {
  const { author, postId } = await setup(page);
  await fill(author, postId, 3);
  const others = await db.post.findMany({
    where: { authorId: author.id, id: { not: postId } },
  });
  const pinned = () =>
    db.post.count({
      where: { authorId: author.id, pinnedAt: { not: null } },
    });
  for (const { id } of others) {
    await page.goto(`/p/${id}`);
    const before = await pinned();
    await choose(page, "Pin to profile");
    await expect.poll(pinned).toBe(before + 1);
  }
  await page.goto(`/p/${postId}`);
  await choose(page, "Pin to profile");
  await expect(toast(page, "You can pin up to 3 posts")).toBeVisible();
  await page.goto(`/p/${others[0].id}`);
  await choose(page, "Unpin from profile");
  await expect.poll(pinned).toBe(2);
});
