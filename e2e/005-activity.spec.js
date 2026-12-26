import { expect, test } from "@playwright/test";
import { signIn } from "./helpers.js";
import { addAccount, db } from "./people.js";
import { button, item, more, shot } from "./security.js";

test.afterAll(() => db.$disconnect());

test("[005-AC34] [005-AC35] Your activity opens from More, shows likes and comments and leads to the post", async ({
  page,
}, info) => {
  const me = await addAccount("active");
  const author = await addAccount("writer");
  const publish = (caption) =>
    db.post.create({
      data: {
        authorId: author.id,
        caption,
        state: "PUBLISHED",
        publishedAt: new Date(),
      },
    });
  const [open, lost] = [await publish("Кӯҳҳои Помир"), await publish("Гум")];
  const minute = (n) => new Date(Date.now() - n * 60_000);
  for (const [index, { id: postId }] of [open, lost].entries()) {
    await db.like.create({
      data: { postId, accountId: me.id, createdAt: minute(5 - index) },
    });
    await db.comment.create({
      data: {
        postId,
        authorId: me.id,
        body: `Шарҳи ${index + 1}`,
        createdAt: minute(5 - index),
      },
    });
  }
  await db.post.update({ where: { id: lost.id }, data: { state: "ARCHIVED" } });

  await signIn(page, me.username);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/settings");
  await more(page);
  await item(page, "Your activity").click();
  await expect(page).toHaveURL("/settings/activity");
  const rows = (name) =>
    page.getByRole("list", { name, exact: true }).getByRole("listitem");
  await expect(rows("Likes")).toHaveCount(2);
  await expect(rows("Likes").first()).toContainText("This post is unavailable");
  await expect(rows("Likes").first().getByRole("link")).toHaveCount(0);
  await expect(rows("Likes").last()).toContainText("Кӯҳҳои Помир");
  await button(page, "Comments").click();
  await expect(rows("Comments").last()).toContainText("Шарҳи 1");
  await expect(page.getByText("Шарҳи 2")).toHaveCount(0);
  await shot(page, info, "005-AC34-activity-1280");
  await page.setViewportSize({ width: 360, height: 740 });
  await expect(rows("Comments")).toHaveCount(2);
  await shot(page, info, "005-AC34-activity-360");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    ),
  ).toBeLessThanOrEqual(0);
  await rows("Comments").last().getByRole("link").click();
  await expect(page).toHaveURL(`/p/${open.id}`);
});

test("[005-AC34] an empty list and a lost connection are said", async ({
  page,
}) => {
  const me = await addAccount("quiet");
  await signIn(page, me.username);
  await page.route("**/api/settings/activity/likes*", (route) => route.abort());
  await page.goto("/settings/activity");
  const retry = button(page, "Try again");
  await expect(retry).toBeVisible({ timeout: 20_000 });
  await page.unroute("**/api/settings/activity/likes*");
  await retry.click();
  await expect(page.getByText("You haven't liked anything yet")).toBeVisible();
  await button(page, "Comments").click();
  await expect(page.getByText("You haven't commented yet")).toBeVisible();
});
