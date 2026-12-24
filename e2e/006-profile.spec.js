import { expect, test } from "@playwright/test";
import { signIn } from "./helpers.js";
import { addAccount, addFollow, db, publish } from "./people.js";
import { button, cards, photo } from "./posts.js";

test.use({ viewport: { width: 1280, height: 900 } });
test.afterAll(() => db.$disconnect());

const tab = (page, name) => page.getByRole("tab", { name });

test("[006-AC20] [006-AC29] profile: Saved only for the owner, Reposts with the author and the note", async ({
  page,
}) => {
  const author = await addAccount("source");
  const me = await addAccount("sharer");
  const friend = await addAccount("friend");
  await addFollow(friend, me);
  const postId = await publish(page, author, [await photo()], {
    caption: "аслӣ",
  });
  const own = { postId, accountId: me.id };
  await db.save.create({ data: own });
  await db.repost.create({ data: { ...own, note: "ин корро бинед" } });
  const link = page
    .getByRole("tabpanel")
    .getByRole("link", { name: `Open the post by @${author.username}` });

  await signIn(page, me.username);
  await page.goto(`/${me.username}`);
  await tab(page, "Saved").click();
  await expect(link).toBeVisible();
  await tab(page, "Reposts").click();
  await expect(link).toBeVisible();

  await signIn(page, friend.username);
  await page.goto(`/${me.username}`);
  await expect(tab(page, "Reposts")).toBeVisible();
  await expect(tab(page, "Saved")).toHaveCount(0);
  await tab(page, "Reposts").click();
  const panel = page.getByRole("tabpanel");
  await expect(panel).toContainText(`@${author.username}`);
  await expect(panel).toContainText("ин корро бинед");
  if (process.env.EVIDENCE)
    await page.screenshot({
      path: `${process.env.EVIDENCE}/006-reposts-1280.png`,
    });
  await link.click();
  await expect(page).toHaveURL(`/p/${postId}`);
});

test("[006-AC39] [006-AC40] a post from the grid opens with comments and menu, a pin shows in the grid", async ({
  page,
}) => {
  const me = await addAccount("grid");
  const fan = await addAccount("fan");
  await addFollow(fan, me);
  const postId = await publish(page, me, [await photo()], {
    caption: "дар шабака",
  });
  await db.post.update({ where: { id: postId }, data: { likesHidden: true } });
  await db.like.create({ data: { postId, accountId: fan.id } });
  await page.goto(`/${me.username}`);
  const cell = page.getByRole("button", { name: /^Open post 1/ });
  await cell.click();
  const dialog = page.getByRole("dialog").first();
  await expect(
    dialog.getByRole("textbox", { name: "Add a comment" }),
  ).toBeVisible();
  await button(dialog, "Post options").click();
  await page.getByRole("menuitem", { name: "Pin to profile" }).click();
  await expect
    .poll(
      async () =>
        (await db.post.findUnique({ where: { id: postId } })).pinnedAt,
    )
    .not.toBe(null);
  await page.goto(`/${me.username}`);
  await expect(cell.getByRole("img", { name: "Pinned" })).toBeVisible();
  await signIn(page, fan.username);
  await page.goto(`/${me.username}`);
  await cell.hover();
  await expect(cell.getByText("(0)")).toHaveCount(1);
  await expect(cell.getByText("1 like")).toHaveCount(0);
});
