import { mkdtemp, open as openFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { signIn } from "./helpers.js";
import { addAccount, addFollow, db, publish } from "./people.js";
import { button, film, photo } from "./posts.js";
import { bar, position, shot, toast, viewer } from "./stories.js";

test.use({ viewport: { width: 1280, height: 900 } });
test.afterAll(() => db.$disconnect());

const composer = (page) => page.getByRole("dialog", { name: "New story" });
const element = (page, kind) =>
  composer(page).locator(`[data-frame] [data-element=${kind}]`);
const choose = (page, file) =>
  composer(page).locator("input[type=file]").setInputFiles(file);
async function start(page, name = "maker") {
  const me = await addAccount(name);
  await signIn(page, me.username);
  await page.goto("/?variant=following");
  await button(bar(page), "New story").click();
  return me;
}
const stories = (me) =>
  db.story.findMany({
    where: { authorId: me.id },
    include: { elements: { orderBy: { id: "asc" } } },
  });

test("[008-AC1] [008-AC2] [008-AC4] [008-AC11] [008-AC12] a photo with elements is placed, published once and opened", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const me = await start(page);
  await choose(page, await photo(800, 400));
  const frame = composer(page).locator("[data-frame]");
  const size = await frame.boundingBox();
  expect(size.width / size.height).toBeCloseTo(9 / 16, 2);
  // Акси паҳн пурра дар миёна меистад.
  await expect(frame.locator("img").first()).toHaveCSS("object-fit", "contain");

  // Майдонҳои холӣ ва дароз.
  await button(composer(page), "Poll").click();
  await button(composer(page), "Done").click();
  await expect(composer(page).getByText("Fill in this field")).toHaveCount(2);
  await composer(page).getByLabel("Answer 1").fill("a".repeat(25));
  await composer(page).getByLabel("Answer 2").fill("No");
  await expect(composer(page).getByText("Up to 24 characters")).toBeVisible();
  await composer(page).getByLabel("Answer 1").fill("Yes");
  await composer(page).getByLabel("Question (optional)").fill("Tea?");
  await shot(page, "008-AC12-poll");
  await button(composer(page), "Done").click();
  await expect(element(page, "POLL")).toContainText("Tea?");
  await expect(button(composer(page), "Poll")).toBeDisabled();

  await button(composer(page), "Link").click();
  await composer(page).getByLabel("Address").fill("javascript:alert(1)");
  await button(composer(page), "Done").click();
  await expect(
    composer(page).getByText("Enter an http or https address"),
  ).toBeVisible();
  await composer(page).getByLabel("Address").fill("https://example.com/x");
  await button(composer(page), "Done").click();
  await button(composer(page), "Slider").click();
  await button(composer(page), "🔥").click();
  await button(composer(page), "Done").click();
  await button(composer(page), "Question").click();
  await composer(page)
    .getByRole("textbox", { name: "Question", exact: true })
    .fill("Ask me");
  await button(composer(page), "Done").click();

  // Муш: ба кунҷ, аз чорчӯба берун намешавад.
  const link = element(page, "LINK");
  const drag = async (toX, toY) => {
    const from = await link.boundingBox();
    await page.mouse.move(from.x + 10, from.y + 10);
    await page.mouse.down();
    await page.mouse.move(toX, toY, { steps: 5 });
    await page.mouse.up();
    return { from, to: await link.boundingBox() };
  };
  const middle = await drag(size.x + 100, size.y + size.height / 2);
  expect(middle.to.y).toBeGreaterThan(middle.from.y + 100);
  const { to: corner } = await drag(size.x - 200, size.y - 200);
  expect(corner.x).toBeGreaterThanOrEqual(size.x);
  expect(corner.y).toBeGreaterThanOrEqual(size.y);
  expect(corner.y).toBeLessThan(middle.to.y);
  // Клавиатура: тирчаҳо мегузаронанд, Delete хориҷ мекунад.
  await element(page, "POLL").focus();
  const before = await element(page, "POLL").boundingBox();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  expect((await element(page, "POLL").boundingBox()).y).toBeLessThan(before.y);
  await element(page, "SLIDER").focus();
  await page.keyboard.press("Delete");
  await expect(element(page, "SLIDER")).toHaveCount(0);
  await shot(page, "008-AC1-composer");

  await button(composer(page), "Publish").dblclick();
  await expect(toast(page, "Story published")).toBeVisible({ timeout: 15000 });
  await expect(composer(page)).toHaveCount(0);
  const [story, ...more] = await stories(me);
  expect(more).toEqual([]);
  expect(story.audience).toBe("ALL");
  const kinds = story.elements.map(({ kind }) => kind).sort();
  expect(kinds).toEqual(["LINK", "POLL", "QUESTION"]);
  const saved = story.elements.find(({ kind }) => kind === "LINK");
  expect([saved.x, saved.y]).toEqual([0, 0]);

  // Ҳалқаи худам ранга аст ва плюс нашри навро мекушояд.
  const own = bar(page).getByRole("button", { name: "Your story: active" });
  await own.click();
  await expect(position(page, 1, 1)).toBeVisible();
  await expect(viewer(page)).toContainText("Tea?");
  await page.keyboard.press("Escape");
  await expect(own).toBeFocused();
  await button(bar(page), "New story").click();
  await expect(button(composer(page), "Choose a photo or video")).toBeVisible();
});

test("[008-AC1] Story opens from the Create menu and from its address", async ({
  page,
}) => {
  await signIn(page, (await addAccount("maker")).username);
  await page.goto("/explore");
  await button(page.getByRole("navigation").first(), "Create").click();
  await page.getByRole("menuitem", { name: "Story", exact: true }).click();
  await expect(composer(page)).toBeVisible();
  await page.goto("/create/story");
  await expect(composer(page)).toBeVisible();
  await expect(page).toHaveURL("/");
});

test("[008-AC3] a wrong type, a file over 100 MB and a video over 60 seconds are refused with the limit", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await start(page);
  const problem = composer(page).getByRole("alert");
  await choose(page, {
    name: "a.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("text"),
  });
  await expect(problem).toContainText("JPEG");
  const dir = await mkdtemp(path.join(os.tmpdir(), "e2e-story-"));
  const big = path.join(dir, "big.mp4");
  const handle = await openFile(big, "w");
  await handle.truncate(100_000_001);
  await handle.close();
  await choose(page, big);
  await expect(problem).toContainText("100 MB");
  const long = (seconds) =>
    film(
      `-f lavfi -i testsrc=s=90x160:r=2:d=${seconds} -pix_fmt yuv420p -c:v libx264 -preset ultrafast`,
    );
  await choose(page, await long(61));
  await expect(problem).toContainText("up to 60 seconds");
  await shot(page, "008-AC3-limit");
  await choose(page, await long(60));
  await expect(button(composer(page), "Publish")).toBeVisible();
});

test("[008-AC5] [008-AC6] [008-AC50] a broken upload keeps the choice, Retry publishes, closing asks first", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const me = await start(page);
  await choose(page, await photo(360, 640));
  await button(composer(page), "Question").click();
  await composer(page)
    .getByRole("textbox", { name: "Question", exact: true })
    .fill("Ask me");
  await button(composer(page), "Done").click();

  await page.keyboard.press("Escape");
  const confirm = page.getByRole("dialog", { name: "Discard the story?" });
  await button(confirm, "Cancel").click();
  await expect(element(page, "QUESTION")).toContainText("Ask me");

  await page.route("**/api/uploads/*/content", (route) => route.abort());
  await button(composer(page), "Publish").click();
  await expect(composer(page).getByRole("alert")).toContainText(
    "The story was not published",
  );
  await expect(element(page, "QUESTION")).toContainText("Ask me");
  await shot(page, "008-AC5-retry");
  expect(await stories(me)).toEqual([]);
  await page.unrouteAll({ behavior: "ignoreErrors" });

  // Ҷавоби нашр гум мешавад: такрор Story-и дуюм намесозад.
  let lost = 0;
  await page.route("**/api/stories", async (route) => {
    if (route.request().method() !== "POST" || lost) return route.continue();
    lost += 1;
    await route.fetch();
    await route.abort();
  });
  await button(composer(page), "Try again").click();
  await expect(composer(page).getByRole("alert")).toBeVisible();
  expect(lost).toBe(1);
  await button(composer(page), "Try again").click();
  await expect(toast(page, "Story published")).toBeVisible({ timeout: 15000 });
  await page.unrouteAll({ behavior: "ignoreErrors" });
  expect(await stories(me)).toHaveLength(1);

  await button(bar(page), "New story").click();
  await choose(page, await photo(360, 640));
  await expect(button(composer(page), "Publish")).toBeVisible();
  await page.keyboard.press("Escape");
  await button(confirm, "Discard").click();
  await expect(composer(page)).toHaveCount(0);
  expect(await stories(me)).toHaveLength(1);
});

test("[008-AC5] a Story that failed in processing shows Retry and Delete to its author", async ({
  page,
}) => {
  test.setTimeout(40_000);
  const me = await addAccount("maker");
  const media = await db.media.create({
    data: {
      ownerId: me.id,
      kind: "story",
      mimeType: "image/jpeg",
      byteSize: 3,
      state: "FAILED",
      queuedAt: new Date(),
    },
  });
  await db.story.create({
    data: {
      authorId: me.id,
      mediaId: media.id,
      state: "FAILED",
      expiresAt: new Date(Date.now() + 1000),
    },
  });
  await signIn(page, me.username);
  await page.goto("/?variant=following");
  const row = page
    .getByRole("status")
    .filter({ hasText: "The story was not published" });
  await expect(button(row, "Try again")).toBeVisible();
  await button(row, "Delete").click();
  await expect(row).toHaveCount(0);
  expect(await stories(me)).toEqual([]);
});

test("[008-AC7] an empty Close Friends list is filled without losing the Story", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const me = await addAccount("maker");
  const friend = await addAccount("friend");
  await addFollow(friend, me);
  await signIn(page, me.username);
  await page.goto("/?variant=following");
  await button(bar(page), "New story").click();
  await choose(page, await photo(360, 640));
  await button(composer(page), "Question").click();
  await composer(page)
    .getByRole("textbox", { name: "Question", exact: true })
    .fill("Ask me");
  await button(composer(page), "Done").click();
  await expect(composer(page).getByLabel("Everyone")).toBeChecked();
  await composer(page).getByLabel("Close Friends").check();
  await expect(composer(page).getByRole("alert")).toHaveText(
    "Your Close Friends list is empty",
  );
  await expect(button(composer(page), "Publish")).toBeDisabled();
  await shot(page, "008-AC7-empty");
  await button(composer(page), "Fill the list").click();
  const list = page.getByRole("dialog", { name: "Close Friends" });
  await button(list, `Add ${friend.username}`).click();
  await expect(button(list, `Remove ${friend.username}`)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(element(page, "QUESTION")).toContainText("Ask me");
  await button(composer(page), "Publish").click();
  await expect(toast(page, "Story published")).toBeVisible({ timeout: 15000 });
  expect((await stories(me))[0].audience).toBe("CLOSE_FRIENDS");
  await expect(
    bar(page).getByRole("button", {
      name: "Your story: active, for close friends",
    }),
  ).toBeVisible();
});

test("[008-AC8] [008-AC9] a post goes to the Story with a mention from the search", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const me = await addAccount("maker");
  const author = await addAccount("poster");
  const blocked = await addAccount("shut");
  await db.restriction.create({
    data: { ownerId: blocked.id, targetId: me.id, blocked: true },
  });
  const postId = await publish(page, author, [await photo()], {
    caption: "nice",
  });
  await signIn(page, me.username);
  await page.goto(`/p/${postId}`);
  await button(page, "Post options").first().click();
  await page.getByRole("menuitem", { name: "Add to story" }).click();
  await expect(composer(page)).toContainText(author.username);
  await button(composer(page), "Mention").click();
  const search = composer(page).getByLabel("Enter a username");
  await search.fill(blocked.username);
  await expect(composer(page)).toContainText("Nobody found");
  await search.fill(`@${author.username}`);
  await composer(page)
    .getByRole("button", { name: new RegExp(author.username) })
    .click();
  await expect(element(page, "MENTION")).toHaveText(`@${author.username}`);
  await shot(page, "008-AC9-composer");
  await button(composer(page), "Publish").click();
  await expect(toast(page, "Story published")).toBeVisible();
  const [story] = await stories(me);
  expect(story.postId).toBe(postId);
  expect(story.elements[0].accountId).toBe(author.id);
  expect(
    await db.notification.count({
      where: { recipientId: author.id, kind: "STORY_MENTION" },
    }),
  ).toBe(1);
});
