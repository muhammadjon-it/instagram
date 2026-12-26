import { expect, test } from "@playwright/test";
import { signIn } from "./helpers.js";
import { addAccount, addFollow, db } from "./people.js";
import { button } from "./posts.js";
import { addStory, HOUR, position, shot, toast, viewer } from "./stories.js";

test.use({ viewport: { width: 1280, height: 900 } });
test.afterAll(() => db.$disconnect());

test("[008-AC37] [008-AC38] [008-AC50] Close Friends in Settings: search, add, remove, failure", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const me = await addAccount("owner");
  const fan = await addAccount("fan");
  const idol = await addAccount("idol");
  await addAccount("stranger");
  await addFollow(fan, me);
  await addFollow(me, idol);
  await signIn(page, me.username);
  await page.goto("/settings/close-friends");
  const members = page.getByRole("region", { name: "On the list" });
  const others = page.getByRole("region", { name: "Followers and following" });
  await expect(members).toContainText("The list is empty");
  await expect(others.getByRole("listitem")).toHaveCount(2);
  await page
    .getByRole("searchbox", { name: "Search people" })
    .fill(idol.username);
  await expect(others.getByRole("listitem")).toHaveCount(1);
  await page.context().setOffline(true);
  await button(others, `Add ${idol.username}`).click();
  await expect(toast(page, /connect/)).toBeVisible();
  await page.context().setOffline(false);
  await expect(button(others, `Add ${idol.username}`)).toBeEnabled();
  await button(others, `Add ${idol.username}`).click();
  await expect(members.getByRole("listitem")).toHaveCount(1);
  await page.getByRole("searchbox", { name: "Search people" }).fill("");
  await shot(page, "008-AC37-close-friends");
  await page.reload();
  await expect(members).toContainText(idol.username);
  expect(await db.notification.count({ where: { recipientId: idol.id } })).toBe(
    0,
  );
  await button(members, `Remove ${idol.username}`).click();
  await expect(members).toContainText("The list is empty");
  await expect(others.getByRole("listitem")).toHaveCount(2);
});

test("[008-AC40] [008-AC41] [008-AC42] [008-AC44] [008-AC45] [008-AC46] an ended Story lives in Archive and in a Highlight", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const me = await addAccount("owner");
  const guest = await addAccount("guest");
  const old = await addStory(page, me, {
    age: 50 * HOUR,
    elements: [{ kind: "POLL", options: ["Yes", "No"] }],
  });
  await addStory(page, me, { age: 30 * HOUR });
  await page.goto("/archive/stories");
  const tiles = page.getByRole("button", { name: /^Open story from/ });
  await expect(tiles).toHaveCount(2);
  await shot(page, "008-AC40-archive");
  await tiles.nth(1).click();
  await expect(position(page, 1, 2)).toBeVisible();
  await expect(viewer(page)).toContainText("Yes");
  await page.keyboard.press("Escape");

  await page.goto(`/${me.username}`);
  const row = page.getByRole("region", { name: "Highlights" });
  await button(row, "New highlight").click();
  const form = page.getByRole("dialog", { name: "New highlight" });
  await expect(button(form, "Next")).toBeDisabled();
  await form.getByLabel("Name").fill("a".repeat(16));
  await expect(form).toContainText("Enter a name of 1 to 15 characters");
  await expect(button(form, "Next")).toBeDisabled();
  await form.getByLabel("Name").fill("Trip");
  await button(form, "Next").click();
  await button(form, "Save").click();
  await expect(form).toContainText("Choose at least one story");
  const pick = form.getByRole("button", { name: /^Story from/ });
  await pick.nth(0).click();
  await pick.nth(1).click();
  await expect(
    form.getByRole("radio", { name: "Cover: story 1" }),
  ).toBeChecked();
  await form.getByRole("radio", { name: "Cover: story 2" }).check();
  await shot(page, "008-AC41-form");
  await page.context().setOffline(true);
  await button(form, "Save").click();
  await expect(toast(page, /connect/)).toBeVisible();
  await expect(form).toContainText("Trip");
  await page.context().setOffline(false);
  await button(form, "Save").click();
  await expect(toast(page, "Highlight saved")).toBeVisible();
  const trip = row.getByRole("button", { name: "Open highlight “Trip”" });
  await expect(trip).toBeVisible();

  // Меҳмон: баъди 24 соат кушода аст, вале овоз ва лайк нест.
  await signIn(page, guest.username);
  await page.goto(`/${me.username}`);
  await expect(button(row, "New highlight")).toHaveCount(0);
  await trip.click();
  const dialog = page.getByRole("dialog", { name: "Stories: Trip" });
  await expect(dialog).toContainText("Yes");
  await expect(button(dialog, "Vote: Yes")).toHaveCount(0);
  await expect(button(dialog, "Like")).toHaveCount(0);
  await expect(dialog).not.toContainText("%");
  await shot(page, "008-AC42-highlight");
  await page.keyboard.press("Escape");
  await page.goto(`/stories/${me.username}/${old.id}`);
  await expect(page.getByRole("dialog").getByRole("alert")).toHaveText(
    "This story is unavailable",
  );

  // Соҳиб: ном ва рӯйхатро иваз мекунад, баъд ҳазф.
  await signIn(page, me.username);
  await page.goto(`/${me.username}`);
  const option = async (name) => {
    await button(dialog, "Story options").click();
    await page.getByRole("menuitem", { name, exact: true }).click();
  };
  await trip.click();
  await option("Edit highlight");
  const edit = page.getByRole("dialog", { name: "Edit highlight" });
  await expect(edit.getByLabel("Name")).toHaveValue("Trip");
  await expect(
    edit.getByRole("radio", { name: "Cover: story 2" }),
  ).toBeChecked();
  await edit
    .getByRole("button", { name: /^Story from/, pressed: true })
    .nth(1)
    .click();
  await button(edit, "Save").click();
  await expect(toast(page, "Highlight saved")).toBeVisible();
  expect(await db.highlightItem.count()).toBeGreaterThan(0);
  const saved = await db.highlight.findFirst({
    where: { accountId: me.id },
    include: { items: true },
  });
  expect(saved.items).toHaveLength(1);
  await trip.click();
  await option("Edit highlight");
  await edit
    .getByRole("button", { name: /^Story from/, pressed: true })
    .click();
  await button(edit, "Save").click();
  const confirm = page.getByRole("dialog", { name: "Delete highlight?" });
  await expect(confirm).toContainText("The stories stay in the archive");
  await button(confirm, "Cancel").click();
  await page.keyboard.press("Escape");
  await expect(edit).toHaveCount(0);
  await option("Delete highlight");
  await button(confirm, "Delete highlight").click();
  await expect(toast(page, "Highlight deleted")).toBeVisible();
  await expect(trip).toHaveCount(0);
  expect(await db.story.count({ where: { authorId: me.id } })).toBe(2);
});

test("[008-AC40] [008-AC43] a Story is added to a Highlight from the viewer, Close Friends stay hidden", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const me = await addAccount("owner");
  const guest = await addAccount("guest");
  const secret = await addStory(page, me, { age: 30 * HOUR });
  await db.story.update({
    where: { id: secret.id },
    data: { audience: "CLOSE_FRIENDS" },
  });
  const open = await addStory(page, me, { age: 28 * HOUR });
  await db.highlight.create({
    data: {
      accountId: me.id,
      name: "Secret",
      items: { create: { storyId: secret.id } },
    },
  });
  await signIn(page, guest.username);
  await page.goto(`/${me.username}`);
  await expect(page.getByRole("tablist").first()).toBeVisible();
  await expect(page.getByText("Secret")).toHaveCount(0);

  await signIn(page, me.username);
  await page.goto("/archive/stories");
  await page
    .getByRole("button", { name: /^Open story from/ })
    .first()
    .click();
  await button(viewer(page), "Story options").click();
  await page.getByRole("menuitem", { name: "Add to highlight" }).click();
  await page
    .getByRole("dialog", { name: "Add to highlight" })
    .getByRole("button", { name: "Secret" })
    .click();
  await expect(toast(page, "Added to the highlight")).toBeVisible();
  expect(await db.highlightItem.count({ where: { storyId: open.id } })).toBe(1);
  await signIn(page, guest.username);
  await page.goto(`/${me.username}`);
  await button(page, "Open highlight “Secret”").click();
  await expect(
    page.getByRole("dialog").getByRole("img", { name: "Story 1 of 1" }),
  ).toBeVisible();
});

test("[008-AC42] many Highlights move by arrows, without a scrollbar", async ({
  page,
}) => {
  const me = await addAccount("owner");
  const { id: storyId } = await addStory(page, me, { age: 30 * HOUR });
  for (let i = 1; i < 12; i += 1)
    await db.highlight.create({
      data: {
        accountId: me.id,
        name: `Trip ${i}`,
        items: { create: { storyId } },
      },
    });
  await signIn(page, me.username);
  await page.goto(`/${me.username}`);
  const row = page.getByRole("region", { name: "Highlights" });
  const next = row.locator("[data-arrow=next]");
  const previous = row.locator("[data-arrow=previous]");
  await expect(next).toBeVisible();
  await expect(previous).toHaveCount(0);
  const list = row.getByRole("list");
  expect(
    await list.evaluate((e) => [
      e.offsetHeight - e.clientHeight,
      getComputedStyle(e).scrollbarWidth,
    ]),
  ).toEqual([0, "none"]);
  await next.click();
  await expect(previous).toBeVisible();
  await expect(next).toHaveCount(0);
  await previous.click();
  await expect(previous).toHaveCount(0);
});

test("[008-AC54] a like notification opens the Story and its kind is switched off in Settings", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const me = await addAccount("owner");
  const fan = await addAccount("fan");
  const story = await addStory(page, me);
  await signIn(page, fan.username);
  await page.goto(`/stories/${me.username}/${story.id}`);
  await button(viewer(page), "Like").click();
  await expect
    .poll(() => db.notification.count({ where: { recipientId: me.id } }))
    .toBe(1);
  await signIn(page, me.username);
  await page.goto("/notifications");
  const row = page
    .getByRole("listitem")
    .filter({ hasText: "liked your story" });
  await shot(page, "008-AC54-notification");
  await row.getByRole("link").first().click();
  await expect(page).toHaveURL(`/stories/${me.username}/${story.id}`);
  await expect(position(page, 1, 1)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(`/${me.username}`);
  await page.goto("/settings/notifications");
  await page.getByRole("switch", { name: "Story likes" }).click();
  await expect
    .poll(
      async () =>
        (await db.profile.findUnique({ where: { accountId: me.id } }))
          .mutedNotifications,
    )
    .toContain("STORY_LIKE");
});
