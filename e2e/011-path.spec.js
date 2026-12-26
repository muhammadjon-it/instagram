import { expect, test } from "@playwright/test";
import {
  addAccount,
  addFollow,
  button,
  cards,
  db,
  photo,
  publish,
  shot,
  signIn,
  stat,
} from "./business.js";

test.afterAll(() => db.$disconnect());

// Роҳи пурраи ду ҳисоб: гузариш → фаъолияти бинанда → омор → бозгашт (аз spec.md).
test("[011-AC2] [011-AC9] [011-AC15] [011-AC21] [011-AC23] [011-AC25] two people: from the switch to the numbers and back", async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const [owner, fan] = [await addAccount("owner"), await addAccount("buyer")];
  const friend = await addAccount("friend");
  await addFollow(fan, friend);
  const open = async (account) => {
    const page = await (
      await browser.newContext({ viewport: { width: 1280, height: 900 } })
    ).newPage();
    await signIn(page, account.username);
    return page;
  };
  const [one, two] = [await open(owner), await open(fan)];
  const id = await publish(one, owner, [await photo(), await photo()], {
    caption: "Моли нав",
  });
  await one.goto("/settings/business");
  await button(one, "Switch to Business").click();
  const box = one.getByRole("dialog");
  await button(box, "Next").click();
  await box.getByRole("radio", { name: "Shop" }).check();
  await button(box, "Next").click();
  await box.getByLabel("Contact email").fill("shop@example.tj");
  await box.getByRole("switch", { name: "Show email on profile" }).click();
  await button(box, "Next").click();
  await button(box, "Switch to Business").click();
  await expect(one).toHaveURL("/business");
  await expect(stat(one, "Views")).toHaveText("0");

  await two.goto(`/${owner.username}`);
  await button(two, "Contact").click();
  await expect(
    two.getByRole("link", { name: /shop@example.tj/ }),
  ).toHaveAttribute("href", "mailto:shop@example.tj");
  await two.keyboard.press("Escape");
  await button(two, "Follow").click();
  await expect(button(two, "Following")).toBeVisible();
  await two.goto("/?variant=following");
  const card = cards(two).first();
  await button(card, "Like").click();
  await button(card, "Save").click();
  await expect.poll(() => db.postView.count({ where: { postId: id } })).toBe(1);
  await two.goto(`/p/${id}`);
  await two.getByRole("textbox", { name: /comment/i }).fill("Чанд пул?");
  await two.keyboard.press("Enter");
  await expect(two.getByText("Чанд пул?")).toBeVisible();
  await expect.poll(() => db.postView.count({ where: { postId: id } })).toBe(2);
  await button(cards(two).first(), "Share").click();
  const panel = two.getByRole("dialog");
  await panel.getByText(friend.username).first().click();
  await button(panel, "Send").click();
  await expect
    .poll(() => db.postShare.count({ where: { postId: id } }))
    .toBe(1);

  await one.goto("/business");
  const expectStats = async (numbers) => {
    for (const [name, value] of Object.entries(numbers))
      await expect(stat(one, name), name).toHaveText(value);
  };
  await expectStats({
    Views: "2",
    Reach: "1",
    Engagement: "4",
    Likes: "1",
    Comments: "1",
    Shares: "1",
    Saves: "1",
    "Profile visits": "1",
    "Follower growth": "+1",
  });
  await shot(one, "011-path-dashboard");
  await one.getByRole("link", { name: /Insights for the post/ }).click();
  await expectStats({ Views: "2", Engagement: "4", Reposts: "0" });
  await expect(one.getByText("Total watch time")).toHaveCount(0);
  await shot(one, "011-AC21-post");

  // Бекор кардани лайк рақамро кам мекунад.
  await button(cards(two).first(), "Like").click();
  await expect.poll(() => db.like.count({ where: { postId: id } })).toBe(0);
  await one.reload();
  await expectStats({ Engagement: "3", Likes: "0" });

  await one.goto("/settings/business");
  await button(one, "Switch back to personal").click();
  await button(box, "Switch back to personal").click();
  await expect(one.getByText("Personal account")).toBeVisible();
  await two.goto(`/${owner.username}`);
  await expect(button(two, "Following")).toBeVisible();
  await expect(button(two, "Contact")).toHaveCount(0);
});
