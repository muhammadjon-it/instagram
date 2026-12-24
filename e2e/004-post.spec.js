import { mkdtemp, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { makeImage, makeVideo } from "../server/tests/helpers/env.js";
import { signIn } from "./helpers.js";
import { addAccount, addFollow, db, publish } from "./people.js";

const { EVIDENCE } = process.env;
const shot = (page, info, name) =>
  page.screenshot({
    path: EVIDENCE ? `${EVIDENCE}/${name}.png` : info.outputPath(`${name}.png`),
  });
const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
const photo = async (width = 400, height = 400) => ({
  mimeType: "image/jpeg",
  buffer: await makeImage(width, height),
});
const video = async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "e2e-video-"));
  const file = await makeVideo(dir, "v.mp4", [
    ..."-f lavfi -i testsrc=s=320x320:r=10:d=4 -f lavfi -i sine=d=4".split(" "),
    ..."-pix_fmt yuv420p -c:v libx264 -c:a aac -shortest".split(" "),
  ]);
  return {
    mimeType: "video/mp4",
    durationMs: 4000,
    buffer: await readFile(file),
  };
};
// Лентаи пур бе коркарди файл: ҳамон акс дар базаи санҷиш нусха мешавад.
async function fill(author, sample, count) {
  const media = await db.media.findFirst({ where: { postId: sample } });
  for (let i = 0; i < count; i += 1) {
    const { id: _, objectKey, displayKey, postId, ...copy } = media;
    const post = await db.post.create({
      data: {
        authorId: author.id,
        caption: `пост ${i}`,
        state: "PUBLISHED",
        aspect: 1,
        publishedAt: new Date(Date.now() - (i + 1) * 60_000),
      },
    });
    await db.media.create({ data: { ...copy, postId: post.id } });
  }
}
const cards = (page) => page.getByRole("article");

test.use({ viewport: { width: 1280, height: 900 } });
test.afterAll(() => db.$disconnect());

test("[004-AC16] [004-AC23] [004-AC25] [004-AC26] [004-AC27] feed card, carousel, caption and post page", async ({
  page,
}, info) => {
  const author = await addAccount("card");
  const reader = await addAccount("reader");
  await addFollow(reader, author);
  const caption = `<b>Сатри як</b> @${author.username} #душанбе\nду\nсе\nчор`;
  const id = await publish(
    page,
    author,
    [await photo(), await photo(), await photo()],
    { caption },
  );
  await signIn(page, reader.username);
  await page.goto("/");
  const card = cards(page).first();
  await expect(card).toContainText("<b>Сатри як</b>");
  await expect(card.locator("time")).toHaveText("now");
  await expect(card.getByText("1/3")).toBeVisible();
  await button(card, "Next").click();
  await expect(card.getByText("2/3")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(card.getByText("3/3")).toBeVisible();
  await expect(button(card, "Next")).toHaveCount(0);
  await expect(card.locator("[data-dots] span")).toHaveCount(3);
  await expect(
    card.getByRole("img", { name: `Photo by @${author.username}, 3 of 3` }),
  ).toBeInViewport();
  await button(card, "more").click();
  await expect(button(card, "less")).toBeVisible();
  await shot(page, info, "004-feed-1280");
  await button(card, "less").click();
  await expect(button(card, "more")).toBeVisible();

  await card.locator("time").click();
  await expect(page).toHaveURL(`/p/${id}`);
  await expect(cards(page)).toHaveCount(1);
  await expect(page.getByText("1/3")).toBeVisible();
  await expect(button(page, "more")).toHaveCount(0);
  await shot(page, info, "004-post-1280");
  await page.getByRole("link", { name: "#душанбе" }).click();
  await expect(page.getByText("Not ready yet")).toBeVisible();
  await page.goBack();
  await page.getByRole("link", { name: `@${author.username}` }).click();
  await expect(page).toHaveURL(`/${author.username}`);
});

test("[004-AC24] [004-AC28] follow state on the post page, private author after unfollow", async ({
  page,
}) => {
  const author = await addAccount("hidden");
  const reader = await addAccount("reader");
  const id = await publish(page, author, [await photo()], { caption: "x" });
  await page.goto(`/p/${id}`);
  await expect(button(page, "Post options")).toBeVisible();
  await expect(button(page, "Follow")).toHaveCount(0);
  await signIn(page, reader.username);
  await page.goto(`/p/${id}`);
  await page.route("**/api/follows", (route) => route.abort());
  await button(page, "Follow").click();
  await expect(page.getByText("Couldn't connect")).toBeVisible();
  await expect(button(page, "Follow")).toBeEnabled();
  await page.unroute("**/api/follows");
  await button(page, "Follow").click();
  await expect(button(page, "Following")).toBeVisible();
  await db.account.update({
    where: { id: author.id },
    data: { visibility: "PRIVATE" },
  });
  await button(page, "Following").click();
  await expect(page.getByText("This post isn't available")).toBeVisible();
  await page.goto("/p/nothing");
  await expect(page.getByText("This post isn't available")).toBeVisible();
});

test("[004-AC13] [004-AC14] the author edits and deletes the post", async ({
  page,
}) => {
  const author = await addAccount("editor");
  const id = await publish(page, author, [await photo()], { caption: "old" });
  await page.goto(`/p/${id}`);
  const menu = async (name) => {
    await button(page, "Post options").click();
    await page.getByRole("menuitem", { name }).click();
  };
  const api = `**/api/posts/${id}`;
  await menu("Edit");
  await page.getByLabel("Caption", { exact: true }).fill("new text");
  await page.route(api, (route) => route.abort());
  await button(page, "Save").click();
  await expect(page.getByText("Couldn't connect")).toBeVisible();
  await expect(page.getByLabel("Caption", { exact: true })).toHaveValue(
    "new text",
  );
  await page.unroute(api);
  await button(page, "Save").click();
  await expect(cards(page)).toContainText("new text");
  await page.reload();
  await expect(cards(page)).toContainText("new text");

  await menu("Delete");
  await button(page, "Cancel").click();
  await expect(cards(page)).toBeVisible();
  await menu("Delete");
  await page.route(api, (route) => route.abort());
  await button(page, "Delete").click();
  await expect(button(page, "Try again")).toBeVisible();
  await page.unroute(api);
  await button(page, "Try again").click();
  await expect(page).toHaveURL(`/${author.username}`);
  await page.goto(`/p/${id}`);
  await expect(page.getByText("This post isn't available")).toBeVisible();
});

test("[004-AC18] [004-AC21] [004-AC22] pages, new posts and return to the reading place", async ({
  page,
}) => {
  const author = await addAccount("many");
  const reader = await addAccount("reader");
  await addFollow(reader, author);
  const id = await publish(page, author, [await photo()], { caption: "first" });
  await fill(author, id, 22);
  await signIn(page, reader.username);
  await page.clock.install();
  await page.goto("/");
  await expect(cards(page)).toHaveCount(10);
  await cards(page).nth(9).scrollIntoViewIfNeeded();
  await expect(cards(page)).toHaveCount(20);
  await cards(page).nth(12).scrollIntoViewIfNeeded();
  const place = cards(page).nth(12);
  const top = async () => Math.round((await place.boundingBox()).y);
  await page.waitForTimeout(300);
  const before = await top();
  const near = (value) =>
    expect.poll(async () => Math.abs((await top()) - value));
  await place.locator("time").click();
  await expect(page).toHaveURL(/\/p\//);
  await page.goBack();
  await expect(page).toHaveURL("/");
  await near(before).toBeLessThan(5);
  await place.getByRole("link", { name: author.username }).first().click();
  await expect(page).toHaveURL(`/${author.username}`);
  await page.getByRole("link", { name: "Home" }).first().click();
  await expect(page).toHaveURL("/");
  await near(before).toBeLessThan(5);

  await db.post.update({
    where: { id },
    data: { publishedAt: new Date(Date.now() + 1000), caption: "fresh" },
  });
  await page.clock.fastForward(31_000);
  await expect(button(page, "New posts")).toBeVisible();
  expect(Math.abs((await top()) - before)).toBeLessThan(5);
  await button(page, "New posts").click();
  await expect(cards(page)).toHaveCount(10);
  await expect(cards(page).first()).toContainText("fresh");
  await expect(button(page, "New posts")).toHaveCount(0);
  for (const count of [20, 23]) {
    await cards(page).last().scrollIntoViewIfNeeded();
    await expect(cards(page)).toHaveCount(count);
  }
  await expect(page.getByText("You're all caught up")).toBeAttached();
});

test("[004-AC17] [004-AC19] [004-AC20] [004-AC35] [004-AC36] error, empty feed, offline and session end", async ({
  page,
  context,
}) => {
  const author = await addAccount("states");
  const reader = await addAccount("reader");
  const follow = await addFollow(reader, author);
  const id = await publish(page, author, [await photo()], { caption: "one" });
  await fill(author, id, 11);
  await signIn(page, reader.username);
  await page.route("**/api/feed?*", (route) => route.abort());
  await page.route("**/api/feed", (route) =>
    route.fulfill({ status: 400, json: {} }),
  );
  await page.goto("/");
  await button(page, "Try again").waitFor();
  await page.unroute("**/api/feed");
  await button(page, "Try again").click();
  await expect(cards(page)).toHaveCount(10);
  await cards(page).nth(9).scrollIntoViewIfNeeded();
  await expect(button(page, "Try again")).toBeVisible({ timeout: 15_000 });
  await expect(cards(page)).toHaveCount(10);
  await context.setOffline(true);
  await expect(cards(page)).toHaveCount(10);
  await context.setOffline(false);
  await page.unroute("**/api/feed?*");
  await db.follow.delete({ where: { id: follow.id } });
  await page.reload();
  await expect(page.getByText("No posts yet")).toBeVisible();
  await button(page, "Create a post").click();
  await expect(page.getByRole("dialog", { name: "New post" })).toBeVisible();
  await page.keyboard.press("Escape");
  await db.session.deleteMany({ where: { accountId: reader.id } });
  await page.getByRole("link", { name: "Home" }).first().click();
  await expect(page).toHaveURL("/login");
});

test("[004-AC29] [004-AC30] [004-AC31] [004-AC32] the player", async ({
  page,
}, info) => {
  const author = await addAccount("video");
  const file = await video();
  const id = await publish(page, author, [file, await photo()], {});
  const media = await db.media.findFirst({
    where: { postId: id, position: 0 },
  });
  await page.route(`**/api/media/${media.id}`, (route) => route.abort());
  await page.goto(`/p/${id}`);
  await expect(page.getByText("The video didn't load")).toBeVisible();
  await page.unroute(`**/api/media/${media.id}`);
  await button(page, "Try again").click();
  const player = page.locator("video");
  const get = (key) => player.evaluate((v, k) => v[k], key);
  await expect.poll(() => get("paused")).toBe(false);
  expect([await get("muted"), await get("loop")]).toEqual([true, true]);
  await button(page, "Turn sound on").click();
  expect(await get("muted")).toBe(false);
  await shot(page, info, "004-player-1280");
  await button(page, "Next").click();
  await expect.poll(() => get("paused")).toBe(true);
  await button(page, "Previous").click();
  await expect.poll(() => get("paused")).toBe(false);
  await button(page, "Pause").click();
  await expect.poll(() => get("paused")).toBe(true);
  await page.getByLabel("Video time").fill("2");
  await expect.poll(() => get("currentTime")).toBeCloseTo(2, 0);
  await button(page, "Next").click();
  await button(page, "Previous").click();
  await page.waitForTimeout(500);
  expect(await get("paused")).toBe(true);
  await button(page, "Play").click();
  await expect.poll(() => get("paused")).toBe(false);
  await button(page, "Full screen").click();
  await expect(button(page, "Exit full screen")).toBeVisible();
  await button(page, "Exit full screen").click();
  await expect(button(page, "Full screen")).toBeVisible();
});
