import { expect, test } from "@playwright/test";
import {
  addAccount,
  addBusiness,
  button,
  db,
  photo,
  publish,
  publishReel,
  shot,
  signIn,
  stat,
} from "./business.js";

test.afterAll(() => db.$disconnect());

const DAY = 86_400_000;
const ago = (days) => new Date(Date.now() - days * DAY);

test("[011-AC16] [011-AC17] [011-AC18] [011-AC20] the dashboard follows the chosen period, an empty account shows zeros", async ({
  page,
}) => {
  const [me, a, b, empty] = [
    await addBusiness("stats"),
    await addAccount("one"),
    await addAccount("two"),
    await addBusiness("empty"),
  ];
  const id = await publish(page, me, [await photo()], { caption: "Numbers" });
  const view = (who, days) =>
    db.postView.create({
      data: { postId: id, accountId: who.id, createdAt: ago(days) },
    });
  for (const days of [0, 0, 3]) await view(a, days);
  for (const days of [0, 20, 40]) await view(b, days);
  await db.like.create({ data: { postId: id, accountId: a.id } });
  await db.save.create({
    data: { postId: id, accountId: b.id, createdAt: ago(3) },
  });
  const follow = (gained, days) =>
    db.followEvent.create({
      data: {
        followerId: a.id,
        followingId: me.id,
        gained,
        createdAt: ago(days),
      },
    });
  await follow(true, 20);
  await follow(false, 3);

  await page.goto(`/${me.username}`);
  await page.getByRole("link", { name: /Professional dashboard/ }).click();
  await expect(page).toHaveURL("/business");
  const expectStats = async (numbers) => {
    for (const [name, value] of Object.entries(numbers))
      await expect(stat(page, name)).toHaveText(value);
  };
  const choose = (name) => page.getByText(name, { exact: true }).click();
  await expect(page.getByText("Last 7 days")).toBeVisible();
  await expectStats({
    Views: "4",
    Reach: "2",
    Engagement: "2",
    Likes: "1",
    Saves: "1",
    "Follower growth": "-1",
    "New follows": "0",
    Unfollows: "1",
  });
  await shot(page, "011-AC16-week");
  await choose("Day");
  await expectStats({ Views: "3", Engagement: "1", "Follower growth": "0" });
  await choose("Month");
  await expectStats({
    Views: "5",
    "Follower growth": "0",
    "New follows": "1",
    Unfollows: "1",
  });

  await page.goto("about:blank");
  await page.context().clearCookies();
  await signIn(page, empty.username);
  await page.goto("/business");
  await expect(page.getByText("No posts yet")).toBeVisible();
  await expect(page.locator("dd")).toHaveCount(11);
  expect(new Set(await page.locator("dd").allTextContents())).toEqual(
    new Set(["0"]),
  );
  await shot(page, "011-AC20-empty");
});

test("[011-AC21] [011-AC22] [011-AC23] Insights of a reel open from its menu, a follow from the player is counted", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const [me, fan] = [await addBusiness("reeler"), await addAccount("watcher")];
  const { id } = await publishReel(page, me, { caption: "Shop tour" });
  await page.goto("about:blank");
  await page.context().clearCookies();
  await signIn(page, fan.username);
  await page.goto(`/reels/${id}`);
  const current = page.locator("article[aria-current]");
  await button(current, "Follow").click();
  await expect(button(current, "Following")).toBeVisible();
  await button(current, "Like").click();
  // Видеои 6-сонияӣ як бор пурра ва бори дуюм сар шуд.
  await expect
    .poll(() => db.postView.count({ where: { postId: id } }), {
      timeout: 20_000,
    })
    .toBe(2);
  await page.goto("/?variant=following");

  await page.goto("about:blank");
  await page.context().clearCookies();
  await signIn(page, me.username);
  await page.goto(`/reels/${id}`);
  await button(page.locator("article[aria-current]"), "Post options").click();
  await page.getByRole("menuitem", { name: "Insights" }).click();
  await expect(page).toHaveURL(`/business/posts/${id}`);
  await expect(stat(page, "Views")).toHaveText("2");
  await expect(stat(page, "Reach")).toHaveText("1");
  await expect(stat(page, "Likes")).toHaveText("1");
  await expect(stat(page, "Follows from this reel")).toHaveText("1");
  await expect(stat(page, "Watched to the end")).toHaveText("50%");
  await expect(stat(page, "Total watch time")).toHaveText(/^\d+ s$/);
  await shot(page, "011-AC22-reel");
  await page.getByRole("link", { name: "Back" }).click();
  await page.getByRole("link", { name: /Insights for the post/ }).click();
  await expect(page).toHaveURL(`/business/posts/${id}`);
});

test("[011-AC24] [011-AC26] a personal account has no insights; loading and a lost connection are clear", async ({
  page,
}) => {
  const [me, plain] = [await addBusiness("net"), await addAccount("plain")];
  const id = await publish(page, plain, [await photo()], { caption: "mine" });
  await page.goto(`/p/${id}`);
  await button(page, "Post options").click();
  await expect(page.getByRole("menuitem", { name: "Edit" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Insights" })).toHaveCount(0);

  await page.goto("about:blank");
  await page.context().clearCookies();
  await signIn(page, me.username);
  await page.goto(`/business/posts/${id}`);
  await expect(page.locator("p[role=alert]")).toHaveText(
    "This post isn't available",
  );
  let release;
  const held = new Promise((resolve) => (release = resolve));
  await page.route("**/api/insights?*", async (route) => {
    await held;
    await route.abort();
  });
  await page.goto("/business");
  await expect(page.locator("[data-skeleton]").first()).toBeVisible();
  release();
  await expect(page.locator("p[role=alert]")).toBeVisible();
  await page.unroute("**/api/insights?*");
  await button(page, "Try again").click();
  await expect(stat(page, "Views")).toHaveText("0");
});
