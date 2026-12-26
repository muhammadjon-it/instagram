import { expect, test } from "@playwright/test";
import { signIn } from "./helpers.js";
import { addAccount, addFollow, db, publish } from "./people.js";
import { button, cards, fill, photo, video } from "./posts.js";

const skeleton = (page) =>
  page.getByRole("main").getByRole("status", { name: "Loading" });
const pair = async (status) => {
  const author = await addAccount("author");
  const reader = await addAccount("reader");
  if (status) await addFollow(reader, author, status);
  return { author, reader };
};

test.use({ viewport: { width: 1280, height: 900 } });
test.afterAll(() => db.$disconnect());

test("[004-AC21] the reading place survives scrolling the profile", async ({
  page,
}) => {
  const { author, reader } = await pair("ACCEPTED");
  const id = await publish(page, author, [await photo()], { caption: "x" });
  await fill(author, id, 22);
  await signIn(page, reader.username);
  await page.goto("/");
  await expect(cards(page)).toHaveCount(10);
  await cards(page).nth(7).scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const place = cards(page).nth(7);
  const top = async () => Math.round((await place.boundingBox()).y);
  const before = await top();
  await place.getByRole("link", { name: author.username }).first().click();
  await expect(page).toHaveURL(`/${author.username}`);
  await expect(page.getByRole("main").locator("img").first()).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 500 });
  await page.mouse.move(640, 300);
  await page.mouse.wheel(0, 600);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(100);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.getByRole("link", { name: "Home" }).first().click();
  await expect(page).toHaveURL("/");
  await expect
    .poll(async () => Math.abs((await top()) - before))
    .toBeLessThan(5);
});

test("[004-AC19] Skeleton, error and Retry on the feed and on the post page", async ({
  page,
}) => {
  const { author, reader } = await pair("ACCEPTED");
  const id = await publish(page, author, [await photo()], { caption: "x" });
  await signIn(page, reader.username);
  for (const [url, api] of [
    ["/?variant=following", "**/api/feed?*"],
    [`/p/${id}`, `**/api/posts/${id}`],
  ]) {
    let release;
    const gate = new Promise((resolve) => (release = resolve));
    await page.route(api, async (route) => {
      await gate;
      await route.fulfill({ status: 400, json: {} }).catch(() => {});
    });
    await page.goto(url);
    await expect(skeleton(page).first()).toBeVisible();
    // Пахши такрорӣ ҳангоми боркунии суст: Skeleton набояд абадӣ монад.
    if (url.includes("variant"))
      await page
        .getByRole("navigation", { name: "Feeds" })
        .getByRole("link", { name: "Following" })
        .click();
    release();
    await expect(button(page, "Try again")).toBeVisible();
    await expect(skeleton(page)).toHaveCount(0);
    await page.unroute(api);
    await button(page, "Try again").click();
    await expect(cards(page)).toHaveCount(1);
  }
});

test("[004-AC24] [004-AC28] Requested, and a private post is gone after unfollowing on the profile", async ({
  page,
}) => {
  const { author, reader } = await pair("PENDING");
  const id = await publish(page, author, [await photo()], { caption: "сир" });
  await signIn(page, reader.username);
  await page.goto(`/p/${id}`);
  await expect(button(page, "Requested")).toBeVisible();
  await button(page, "Requested").click();
  await expect(button(page, "Follow")).toBeVisible();

  await addFollow(reader, author);
  await db.account.update({
    where: { id: author.id },
    data: { visibility: "PRIVATE" },
  });
  await page.reload();
  await expect(button(page, "Following")).toBeVisible();
  await cards(page)
    .getByRole("link", { name: author.username })
    .first()
    .click();
  await expect(page).toHaveURL(`/${author.username}`);
  await button(page, "Following").click();
  await page.getByRole("menuitem", { name: "Unfollow" }).click();
  await button(page, "Unfollow").click();
  await expect(button(page, "Follow")).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(`/p/${id}`);
  await expect(page.getByText("This post isn't available")).toBeVisible();
  await expect(page.getByText("сир")).toHaveCount(0);
  await page.goto("/p/pending");
  await expect(page.getByText("This post isn't available")).toBeVisible();
});

test("[004-AC14] a refused deletion is not shown as done", async ({ page }) => {
  const { author, reader } = await pair();
  const id = await publish(page, author, [await photo()], { caption: "x" });
  await page.goto(`/p/${id}`);
  await button(page, "Post options").click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  // Дар табаи дигар ба ҳисоби дигар даромаданд.
  await signIn(page, reader.username);
  await button(page, "Delete").click();
  await expect(button(page, "Try again")).toBeVisible();
  await expect(page.getByText("Post deleted")).toHaveCount(0);
  expect(await db.post.count({ where: { id } })).toBe(1);
});

test("[004-AC14] another account in the next tab does not turn a private post into a deleted one", async ({
  page,
}) => {
  const { author, reader } = await pair();
  const id = await publish(page, author, [await photo()], { caption: "x" });
  await db.account.update({
    where: { id: author.id },
    data: { visibility: "PRIVATE" },
  });
  await page.goto(`/p/${id}`);
  await button(page, "Post options").click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await signIn(page, reader.username);
  await button(page, "Delete").click();
  await expect(button(page, "Try again")).toBeVisible();
  await expect(page.getByText("Post deleted")).toHaveCount(0);
  expect(await db.post.count({ where: { id } })).toBe(1);
});

test("[004-AC30] a video paused from outside stays paused after a sound change and after scrolling back", async ({
  page,
}) => {
  const { author } = await pair();
  const id = await publish(page, author, [await video()], {});
  await page.goto(`/p/${id}`);
  await page.addStyleTag({ content: "body { padding-bottom: 2000px }" });
  const player = page.locator("video");
  const paused = () => player.evaluate((v) => v.paused);
  await expect.poll(paused).toBe(false);
  await player.evaluate((v) => v.pause());
  await expect(button(page, "Play")).toBeVisible();
  // Мемонад: интизор мешавем, ки видео дубора сар нашавад.
  const stays = async () => {
    await page.waitForTimeout(500);
    expect(await paused()).toBe(true);
  };
  await button(page, "Turn sound on").click();
  await stays();
  await page.evaluate(() => window.scrollTo(0, 1500));
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(0, 0));
  await stays();
  await button(page, "Play").click();
  await expect.poll(paused).toBe(false);
});

test("[004-AC25] a post with one file has no arrows, dots or counter", async ({
  page,
}) => {
  const { author } = await pair();
  const id = await publish(page, author, [await photo()], { caption: "x" });
  await page.goto(`/p/${id}`);
  await expect(cards(page).getByRole("img").first()).toBeVisible();
  await expect(button(page, "Next")).toHaveCount(0);
  await expect(button(page, "Previous")).toHaveCount(0);
  await expect(page.locator("[data-dots]")).toHaveCount(0);
  await expect(page.getByText("1/1")).toHaveCount(0);
});

test("[004-AC29] [004-AC30] half visible rule, Play works after an outside pause", async ({
  page,
}) => {
  const { author } = await pair();
  const id = await publish(page, author, [await video()], {});
  await page.goto(`/p/${id}`);
  await page.addStyleTag({ content: "body { padding-bottom: 2000px }" });
  const player = page.locator("video");
  const paused = () => player.evaluate((v) => v.paused);
  await expect.poll(paused).toBe(false);
  // Чанд қисми видео дар боло аз экран берун аст.
  const hide = (part) =>
    player.evaluate((v, p) => {
      const { top, height } = v.getBoundingClientRect();
      window.scrollBy({ top: top + height * p, behavior: "instant" });
    }, part);
  await hide(0.7);
  await expect.poll(paused).toBe(true);
  await hide(0.3);
  await expect.poll(paused).toBe(false);
  await player.evaluate((v) => v.pause());
  await button(page, "Play").click();
  await expect.poll(paused).toBe(false);
});

test("[004-AC34] feed and player work by keyboard, focus is not lost", async ({
  page,
}) => {
  const { author, reader } = await pair("ACCEPTED");
  await publish(page, author, [await video(), await photo()], {
    caption: "як\nду\nсе\nчор",
  });
  await signIn(page, reader.username);
  await page.goto("/?variant=following");
  await expect(cards(page)).toHaveCount(1);
  await expect(button(page, "Pause")).toBeVisible();
  const reach = async (target) => {
    for (let i = 0; i < 40; i += 1) {
      if (await target.evaluate((e) => e === document.activeElement)) break;
      await page.keyboard.press("Tab");
    }
    await expect(target).toBeFocused();
  };
  const press = async (name) => {
    await reach(button(page, name));
    await page.keyboard.press("Enter");
  };
  await press("Pause");
  await expect(button(page, "Play")).toBeVisible();
  await reach(page.getByLabel("Video time"));
  await page.keyboard.press("ArrowRight");
  await reach(button(page, "Full screen"));
  await press("Turn sound on");
  await expect(button(page, "Turn sound off")).toBeVisible();
  await press("Next");
  await expect(page.getByText("2/2")).toBeVisible();
  // Тугмаи «Next» нест шуд, вале тирчаи клавиатура кор мекунад.
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("1/2")).toBeVisible();
  await reach(button(page, "Turn sound off"));
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText("2/2")).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("1/2")).toBeVisible();
  await press("… more");
  await expect(button(page, "less")).toBeFocused();
});
