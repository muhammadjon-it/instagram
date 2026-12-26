import { expect, test } from "@playwright/test";
import { photo } from "./posts.js";
import {
  addAccount,
  addFollow,
  button,
  copyReel,
  current,
  db,
  film,
  following,
  paused,
  playing,
  shot,
  signIn,
  world,
} from "./reels.js";
import { WEB } from "./slot.js";

test.describe.configure({ timeout: 60_000 });
test.afterAll(() => db.$disconnect());

const item = (page, name) => page.getByRole("menuitem", { name, exact: true });
const menu = (page) => button(current(page), "Post options").click();
const choose = async (page, name) => {
  await menu(page);
  await item(page, name).click();
  await expect(page.getByRole("menuitem")).toHaveCount(0);
};
const toast = (page, text) =>
  page.locator("[role=status] > p", { hasText: text });
const dialog = (page, name) => page.getByRole("dialog", { name });
const reelOf = (id) => db.post.findUniqueOrThrow({ where: { id } });

test("[010-AC10] like, repost and save change at once with counts, a server error puts them back", async ({
  browser,
}) => {
  const { reels, page } = await world(browser, 1);
  await following(page);
  const rail = current(page);
  const pressed = (name, value) =>
    expect(button(rail, name)).toHaveAttribute("aria-pressed", value);
  for (const name of [
    "Like",
    "Comments",
    "Repost",
    "Share",
    "Save",
    "Post options",
  ])
    await expect(button(rail, name)).toBeVisible();

  // Рӯйхат пеш аз расидани лайк ба сервер кушода мешавад ва баъд худаш нав мешавад.
  await page.route("**/api/likes", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.continue();
  });
  await button(rail, "Like").click();
  await pressed("Like", "true");
  await expect(button(rail, "1 like")).toBeVisible();
  await button(rail, "1 like").click();
  await expect(dialog(page, "Likes").getByRole("listitem")).toHaveCount(1);
  await page.unroute("**/api/likes");
  await page.keyboard.press("Escape");
  await button(rail, "Save").click();
  await pressed("Save", "true");
  await button(rail, "Repost").click();
  await button(dialog(page, "Repost"), "Repost").click();
  await pressed("Repost", "true");
  await expect
    .poll(async () => {
      const { id } = reels[0];
      return [
        await db.like.count({ where: { postId: id } }),
        await db.save.count({ where: { postId: id } }),
        await db.repost.count({ where: { postId: id } }),
      ];
    })
    .toEqual([1, 1, 1]);

  await page.route("**/api/likes", (route) =>
    route.fulfill({
      status: 500,
      json: { code: "INTERNAL", messageKey: "errors.internal" },
    }),
  );
  await button(rail, "Like").click();
  await expect(page.locator("[role=alert]").first()).toBeVisible();
  await pressed("Like", "true");
  await expect(button(rail, "1 like")).toBeVisible();
});

test("[010-AC11] comments open beside the video on a computer and from below on a phone", async ({
  browser,
}) => {
  const { reels, page } = await world(browser, 1);
  await following(page);
  await playing(page);
  const before = await film(page).boundingBox();
  await button(current(page), "Comments").click();
  const side = page.getByRole("complementary", { name: "Comments" });
  await expect(side).toBeVisible();
  const box = await side.boundingBox();
  expect(box.x).toBeGreaterThan(before.x + 100);
  await side.getByRole("textbox", { name: "Add a comment" }).fill("Зебо аст");
  await button(side, "Post").click();
  await expect(side.getByText("Зебо аст")).toBeVisible();
  await expect(button(current(page), "View all comments (1)")).toBeVisible();
  await playing(page);
  await shot(page, "010-AC11-comments-1280");
  await button(side, "Close").click();
  await expect(side).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 844 });
  await button(current(page), "Comments").click();
  const sheet = dialog(page, "Comments");
  await expect(sheet.getByText("Зебо аст")).toBeVisible();
  const low = await sheet.boundingBox();
  expect(Math.round(low.y + low.height)).toBe(844);
  await shot(page, "010-AC11-comments-390");
  expect(await db.comment.count({ where: { postId: reels[0].id } })).toBe(1);
});

test("[010-AC12] [010-AC36] share to a chat, the card obeys the viewer's rights; copy link and story", async ({
  browser,
}) => {
  const { author, reader, reels, page } = await world(browser, 1);
  const friend = await addAccount("friend");
  await addFollow(reader, friend);
  await addFollow(friend, reader);
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await following(page);
  await button(current(page), "Share").click();
  const panel = dialog(page, "Share");
  await panel.getByRole("button", { name: friend.username }).click();
  await button(panel, "Send").click();
  await expect(panel).toHaveCount(0);
  await expect(button(current(page), "Share")).toBeVisible();

  const other = await (
    await browser.newContext({ viewport: { width: 1280, height: 900 } })
  ).newPage();
  await signIn(other, friend.username);
  await other.goto("/direct");
  await other
    .getByRole("link", { name: new RegExp(reader.username) })
    .first()
    .click();
  const card = other
    .getByRole("log")
    .getByRole("link", { name: `Reel by @${author.username}` });
  await expect(card).toBeVisible();
  await shot(other, "010-AC12-card-1280");
  await card.click();
  await expect(other).toHaveURL(`/reels/${reels[0].id}`);
  await expect(current(other)).toHaveAttribute("data-reel", reels[0].id);
  await db.account.update({
    where: { id: author.id },
    data: { visibility: "PRIVATE" },
  });
  await other.goto("/direct");
  await other
    .getByRole("link", { name: new RegExp(reader.username) })
    .first()
    .click();
  await expect(card).toHaveCount(0);
  await expect(other.getByRole("log").getByText(/unavailable/)).toBeVisible();
  await db.account.update({
    where: { id: author.id },
    data: { visibility: "PUBLIC" },
  });

  await choose(page, "Copy link");
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(`${WEB}/reels/${reels[0].id}`);
  await choose(page, "Add to story");
  await expect(page.getByRole("dialog").first()).toBeVisible();
});

test("[010-AC13] [010-AC28] download and remix are offered only while the author allows them", async ({
  browser,
}) => {
  const { reels, page } = await world(browser, 1);
  const [{ id }] = reels;
  await following(page);
  await menu(page);
  await expect(item(page, "Copy link")).toBeVisible();
  await expect(item(page, "Download")).toHaveCount(0);
  await expect(item(page, "Remix this reel")).toBeVisible();
  await page.keyboard.press("Escape");
  const file = () => page.request.get(`/api/reels/${id}/download`);
  expect((await file()).status()).toBe(403);

  await db.post.update({
    where: { id },
    data: { allowDownload: true, allowRemix: false },
  });
  await page.reload();
  await playing(page);
  await menu(page);
  await expect(item(page, "Remix this reel")).toHaveCount(0);
  const download = page.waitForEvent("download");
  await item(page, "Download").click();
  expect((await download).suggestedFilename()).toMatch(/\.mp4$/);
  expect((await file()).headers()["content-type"]).toBe("video/mp4");
});

test("[010-AC14] avatar, name, mention, hashtag and audio lead to their pages; three follow states", async ({
  browser,
}) => {
  const { author, reader, reels, page } = await world(browser, 1);
  await db.follow.deleteMany({ where: { followerId: reader.id } });
  await db.post.update({
    where: { id: reels[0].id },
    data: { caption: `Бо @${reader.username} дар #кӯҳҳо` },
  });
  const path = `/reels/${reels[0].id}`;
  await page.goto(path);
  await button(current(page), "Follow").click();
  await expect(button(current(page), "Following")).toBeVisible();
  await button(current(page), "Following").click();
  await expect(button(current(page), "Follow")).toBeVisible();
  for (const [name, url] of [
    [`@${reader.username}`, `/${reader.username}`],
    ["#кӯҳҳо", `/tags/${encodeURIComponent("кӯҳҳо")}`],
    [author.username, `/${author.username}`],
    [/^Audio page/, /\/audio\/.+/],
  ]) {
    await page.goto(path);
    await current(page).getByRole("link", { name }).first().click();
    await expect(page).toHaveURL(url);
  }

  const closed = await addAccount("closed", { visibility: "PRIVATE" });
  await addFollow(reader, closed);
  const hidden = await copyReel(reels[0], closed, { caption: "махфӣ" });
  await page.goto(`/reels/${hidden.id}`);
  await button(current(page), "Following").click();
  await expect
    .poll(() =>
      db.follow.count({
        where: { followerId: reader.id, followingId: closed.id },
      }),
    )
    .toBe(0);
  await page.goto(`/reels/${hidden.id}`);
  await expect(page.getByText("This reel is unavailable")).toBeVisible();
});

test("[010-AC15] [010-AC32] menu of another person's reel: every taste action can be undone at once", async ({
  browser,
}) => {
  const { author, reader, reels, page } = await world(browser, 1);
  const postId = reels[0].id;
  await following(page);
  await playing(page);
  await menu(page);
  for (const name of [
    "Report",
    "Interested",
    "Not interested",
    "Don't suggest this account",
    "Hide",
    "Save",
    "Copy link",
    "About this account",
  ])
    await expect(item(page, name)).toBeVisible();
  await shot(page, "010-AC15-menu-1280");
  await page.keyboard.press("Escape");

  const rows = () => db.postPreference.findMany({ where: { postId } });
  await choose(page, "Interested");
  await expect(
    page.getByText("You will see more reels like this"),
  ).toBeVisible();
  await expect.poll(async () => (await rows())[0]?.kind).toBe("INTERESTED");
  await playing(page);
  await button(current(page), "Undo").click();
  await expect.poll(async () => (await rows()).length).toBe(0);

  await choose(page, "Not interested");
  await expect(
    page.getByText("You will see fewer reels like this"),
  ).toBeVisible();
  await paused(page);
  await shot(page, "010-AC15-not-interested-1280");
  await button(current(page), "Undo").click();
  await expect.poll(async () => (await rows()).length).toBe(0);
  await playing(page);

  const avoided = () =>
    db.suggestionBlock.count({
      where: { ownerId: reader.id, targetId: author.id },
    });
  await choose(page, "Don't suggest this account");
  await expect.poll(avoided).toBe(1);
  await button(current(page), "Undo").click();
  await expect.poll(avoided).toBe(0);

  const hidden = () => db.hiddenPost.count({ where: { postId } });
  await choose(page, "Hide");
  await expect.poll(hidden).toBe(1);
  await button(current(page), "Undo").click();
  await expect.poll(hidden).toBe(0);

  await choose(page, "Report");
  await button(dialog(page, "Why are you reporting this?"), "Spam").click();
  await expect(toast(page, "Thanks, your report was received")).toBeVisible();
  await choose(page, "About this account");
  await expect(dialog(page, "About this account")).toContainText("Joined");
});

test("[010-AC27] [010-AC28] the author edits caption and cover, pins, hides likes, closes comments, archives and deletes", async ({
  browser,
}) => {
  test.setTimeout(90_000);
  const { author, reels, page } = await world(browser, 1);
  const { id } = reels[0];
  await signIn(page, author.username);
  await page.goto(`/reels/${id}`);
  await choose(page, "Edit");
  const edit = dialog(page, "Edit caption");
  await edit.getByRole("textbox").fill("матни нав");
  await button(edit, "Save").click();
  await expect(current(page)).toContainText("матни нав");

  const poster = () =>
    db.media.findFirst({ where: { postId: id } }).then((m) => m.posterKey);
  const first = await poster();
  await choose(page, "Change cover");
  const cover = dialog(page, "Change cover");
  const frame = cover.getByRole("slider", { name: "Cover frame" });
  await frame.focus();
  for (let i = 0; i < 20; i += 1) await page.keyboard.press("ArrowRight");
  await expect(frame).toHaveAttribute("aria-valuetext", "2.0");
  await shot(page, "010-AC27-cover-1280");
  await button(cover, "Save").click();
  await expect(cover).toHaveCount(0);
  const second = await poster();
  expect(second).not.toBe(first);
  await choose(page, "Change cover");
  await cover
    .locator("input[type=file]")
    .setInputFiles(await photo(360, 640, "cover.jpg"));
  await expect(
    cover.getByRole("img", { name: "Selected cover" }),
  ).toBeVisible();
  await button(cover, "Save").click();
  await expect(cover).toHaveCount(0);
  expect(await poster()).not.toBe(second);

  for (const [name, field, value] of [
    ["Turn off remixes", "allowRemix", false],
    ["Allow downloads", "allowDownload", true],
    ["Remove from feed", "inFeed", false],
    ["Hide like count", "likesHidden", true],
    ["Turn off comments", "commentsOff", true],
  ]) {
    await choose(page, name);
    await expect
      .poll(async () => (await reelOf(id))[field], { message: name })
      .toBe(value);
  }
  await choose(page, "Pin to profile");
  await expect.poll(async () => (await reelOf(id)).pinnedAt).not.toBeNull();

  await choose(page, "Archive");
  await expect(
    page.getByText("This reel is archived, only you can see it"),
  ).toBeVisible();
  await choose(page, "Restore");
  await expect.poll(async () => (await reelOf(id)).state).toBe("PUBLISHED");
  await choose(page, "Delete");
  await button(page.getByRole("dialog").last(), "Delete").click();
  await expect.poll(() => db.post.count({ where: { id } })).toBe(0);
  await expect(page.locator(`[data-reel="${id}"]`)).toHaveCount(0);
});
