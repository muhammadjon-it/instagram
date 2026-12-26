// Иловаҳои пост (018) дар браузер. Сурат: EVIDENCE=<папка>.
import { expect, test } from "@playwright/test";
import { signIn } from "./helpers.js";
import { addAccount, addFollow, db, publish } from "./people.js";
import { button, photo } from "./posts.js";

const { EVIDENCE } = process.env;
const shot = (page, info, name) =>
  page.screenshot({
    path: EVIDENCE ? `${EVIDENCE}/${name}.png` : info.outputPath(`${name}.png`),
  });
const dialog = (page) => page.getByRole("dialog");
const toCaption = async (page) => {
  await page.goto("/create/post");
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles([await photo()]);
  await button(page, "Next").click();
  await button(page, "Next").click();
};
test.use({ viewport: { width: 1280, height: 900 } });
test.afterAll(() => db.$disconnect());

test("[018-AC1] [018-AC2] an invitation is accepted on the post and the post is in both profiles", async ({
  page,
  browser,
}, info) => {
  test.setTimeout(90_000);
  const [me, friend] = [await addAccount("collab"), await addAccount("friend")];
  await addFollow(me, friend);
  await signIn(page, me.username);
  await toCaption(page);
  await button(page, "Invite collaborator").click();
  await page.getByRole("textbox", { name: "Search" }).fill(friend.username);
  await page.getByRole("checkbox", { name: friend.username }).click();
  await button(dialog(page).last(), "Invite").click();
  await shot(page, info, "018-AC1-invite-1280");
  await button(page, "Publish").click();
  await page.getByRole("link", { name: "Open the post" }).click();
  await expect(page).toHaveURL(/\/p\//);
  const url = page.url();
  const other = await browser.newPage();
  await signIn(other, friend.username);
  await other.goto(url);
  await button(other, "Accept").click();
  await expect(
    other.getByText("The post is now in your profile"),
  ).toBeVisible();
  await expect(other.getByRole("article")).toContainText(
    `and ${friend.username}`,
  );
  await other.goto(`/${friend.username}`);
  await expect(button(other, "Open post 1")).toBeVisible();
  await shot(other, info, "018-AC2-profile-1280");
  await other.close();
});

test("[018-AC5] [018-AC6] a post is scheduled, listed only for the author and published at once by hand", async ({
  page,
}, info) => {
  test.setTimeout(90_000);
  const me = await addAccount("plan");
  await signIn(page, me.username);
  await toCaption(page);
  await page.getByRole("switch", { name: "Schedule this post" }).click();
  await expect(page.getByLabel("Publish time")).toBeVisible();
  await button(page, "Publish").click();
  await expect(page.getByText("The post is scheduled")).toBeVisible({
    timeout: 30_000,
  });
  await page.getByRole("link", { name: "See scheduled" }).click();
  await expect(page).toHaveURL(/archive\/scheduled/);
  await shot(page, info, "018-AC6-scheduled-1280");
  await page.getByRole("list", { name: "Scheduled" }).getByRole("link").click();
  await expect(page.getByText(/Will be published/)).toBeVisible();
  await button(page, "Post options").click();
  await button(page, "Publish now").click();
  await expect(page.getByText(/Will be published/)).toBeHidden();
});

test("[018-AC9] [018-AC10] [018-AC11] [018-AC22] post settings change alt text, AI label and audience", async ({
  page,
}, info) => {
  test.setTimeout(90_000);
  const me = await addAccount("options");
  const id = await publish(page, me, [await photo()], { caption: "сурат" });
  await page.goto(`/p/${id}`);
  // Бе тавсиф: ном ва сана.
  await expect(
    page.getByAltText(
      new RegExp(`${me.username}.*${new Date().getFullYear()}`),
    ),
  ).toBeVisible();
  await button(page, "Post options").click();
  await button(page, "Post settings").click();
  await dialog(page).getByLabel("Alt text for photo 1").fill("Кӯҳи баланд");
  await dialog(page).getByRole("switch", { name: "Made with AI" }).click();
  await dialog(page).getByLabel("Who can comment").selectOption("NOBODY");
  await shot(page, info, "018-AC11-settings-1280");
  await button(dialog(page), "Save").click();
  await expect(page.getByAltText("Кӯҳи баланд")).toBeVisible();
  await expect(page.getByRole("article")).toContainText("Made with AI");
  await expect(page.getByText("Comments are turned off")).toBeVisible();
});

test("[018-AC16] a comment with only a sticker", async ({ page }, info) => {
  test.setTimeout(60_000);
  const me = await addAccount("sticker");
  const id = await publish(page, me, [await photo()], { caption: "сурат" });
  await page.goto(`/p/${id}`);
  await button(page, "Choose a sticker").click();
  await button(page, "Add heart sticker").click();
  await button(page, "Post").click();
  await expect(
    page.getByRole("list", { name: "Comments" }).getByAltText("Sticker: heart"),
  ).toBeVisible();
  await shot(page, info, "018-AC16-sticker-1280");
});

// Ваҳоб 2026-12-26 папкаҳои захираро аз экран бардошт (specs/interactions.md). Қоидаҳои сервер дар integration/018-extras санҷида мешаванд.
test.fixme("[018-AC18] [018-AC19] a friend joins the shared collection from Saved", async ({
  page,
  browser,
}, info) => {
  test.setTimeout(60_000);
  const [me, friend] = [await addAccount("shared"), await addAccount("member")];
  await addFollow(me, friend);
  const { id } = await db.collection.create({
    data: { accountId: me.id, name: "Trip" },
  });
  await signIn(page, me.username);
  await page.goto(`/saved/${id}`);
  await button(page, "Collection options").click();
  await page.getByRole("menuitem", { name: "Members" }).click();
  await button(page, "Invite friends").click();
  await page.getByRole("textbox", { name: "Search" }).fill(friend.username);
  await page.getByRole("checkbox", { name: friend.username }).click();
  await button(dialog(page), "Invite").click();
  await expect(dialog(page)).toContainText("Invited");
  await shot(page, info, "018-AC18-members-1280");
  const other = await browser.newPage();
  await signIn(other, friend.username);
  await other.goto("/saved");
  await button(other, "Accept").click();
  await expect(other.getByRole("link", { name: /Trip/ })).toBeVisible();
  await other.close();
});
