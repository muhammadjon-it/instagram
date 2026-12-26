import { expect, test } from "@playwright/test";
import messages from "../client/src/features/explore/messages.ts";
import {
  addAccount,
  addFollow,
  button,
  closeOthers,
  db,
  link,
  loaded,
  openOthers,
  shot,
  signIn,
} from "./explore.js";

test.use({ viewport: { width: 1440, height: 900 } });
test.beforeEach(closeOthers);
test.afterAll(openOthers);

const row = (scope, { username }) =>
  scope.getByRole("listitem").filter({ hasText: username });

test("[012-AC13] [012-AC14] [012-AC15] the right panel: own profile, Switch, five accounts with a reason", async ({
  page,
}) => {
  const me = await addAccount("me", { profile: { displayName: "Ман" } });
  const friend = await addAccount("friend");
  const hidden = await addAccount("hidden", { visibility: "PRIVATE" });
  await addFollow(me, friend);
  const mutual = await addAccount("mutual");
  const fan = await addAccount("fan");
  await addFollow(friend, mutual);
  // Обунаи профили Private сабаб намешавад.
  await addFollow(hidden, fan);
  await addFollow(fan, me);
  const blocked = await addAccount("blocked");
  await addFollow(friend, blocked);
  await db.restriction.create({
    data: { ownerId: me.id, targetId: blocked.id, blocked: true },
  });
  await signIn(page, me.username);
  await page.goto("/");
  const panel = page.getByRole("complementary");
  await expect(
    panel.getByRole("link", { name: new RegExp(me.username) }),
  ).toBeVisible();
  const list = panel.getByRole("region", { name: "Suggested for you" });
  await expect(list.getByRole("listitem")).toHaveCount(5);
  await expect(list.getByRole("listitem").nth(0)).toContainText(
    `Followed by @${friend.username}`,
  );
  await expect(list.getByRole("listitem").nth(1)).toContainText("Follows you");
  await expect(row(list, fan)).not.toContainText(hidden.username);
  await expect(list).not.toContainText(blocked.username);
  await expect(link(list, friend.username)).toHaveCount(0);
  await loaded(page);
  await shot(page, "012-AC13-right-panel");
  await button(row(list, mutual), "Follow").click();
  await expect(button(row(list, mutual), "Following")).toBeVisible();
  for (const name of ["About", "Help", "Privacy", "Terms"])
    await expect(link(panel, name)).toBeVisible();
  await button(panel, "Switch").click();
  await expect(
    page.getByRole("dialog", { name: "Switch accounts" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 1000, height: 900 });
  await expect(panel).toBeHidden();
});

test("[012-AC16] See all: pages, refuse with Undo", async ({ page }) => {
  const me = await addAccount("me");
  const friend = await addAccount("friend");
  await addFollow(me, friend);
  const people = [];
  for (let i = 0; i < 23; i += 1) people.push(await addAccount("person"));
  for (const person of people) await addFollow(friend, person);
  await signIn(page, me.username);
  await page.goto("/");
  await link(page.getByRole("complementary"), "See all").click();
  await expect(page).toHaveURL("/explore/people");
  const main = page.getByRole("main");
  const rows = main.getByRole("listitem");
  await expect(rows).toHaveCount(20);
  await rows.last().scrollIntoViewIfNeeded();
  for (const person of people)
    await expect(row(main, person)).toHaveCount(1, { timeout: 10_000 });
  const one = people[0];
  const refuse = button(main, `Don't suggest @${one.username}`);
  const saved = () =>
    db.restriction.count({ where: { ownerId: me.id, targetId: one.id } });
  await refuse.click();
  await expect(row(main, one)).toContainText("will not be suggested");
  await loaded(page);
  await shot(page, "012-AC16-see-all");
  await button(row(main, one), "Undo").click();
  await expect(refuse).toBeVisible();
  await refuse.click();
  await expect(row(main, one)).toContainText("will not be suggested");
  await page.reload();
  await expect(rows.first()).toBeVisible();
  await expect(row(main, one)).toHaveCount(0);
  expect(await saved()).toBeLessThanOrEqual(1);
});

test("[012-AC17] About, Help, Privacy and Terms open without login in three languages", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 760 });
  for (const id of ["about", "help", "privacy", "terms"]) {
    await page.goto(`/${id}`);
    for (const language of ["tg", "ru", "en"]) {
      const words = messages[language].info[id];
      await page.getByRole("combobox").selectOption(language);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        words.title,
      );
      await expect(page.getByText(words.text[0])).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
    await shot(page, `012-AC17-${id}`);
  }
  await page.goto("/terms");
  await link(page, "Privacy").click();
  await expect(page).toHaveURL("/privacy");
});
