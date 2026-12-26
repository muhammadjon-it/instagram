import { expect, test } from "@playwright/test";
import {
  addAccount,
  addFollow,
  button,
  call,
  copyReel,
  current,
  db,
  film,
  following,
  paused,
  playing,
  settled,
  shot,
  signIn,
  openTab,
  tab,
  world,
} from "./reels.js";

test.describe.configure({ timeout: 60_000 });
test.afterAll(() => db.$disconnect());

const near = (a, b, by = 2) => expect(Math.abs(a - b)).toBeLessThanOrEqual(by);
const at = (page) => film(page).evaluate((v) => v.currentTime);

test("[010-AC1] [010-AC2] [010-AC3] three lists: portrait video in the centre, order, friend's name and empty text", async ({
  browser,
}) => {
  const { author, reader, reels, page } = await world(browser, 3);
  await following(page);
  const box = await film(page).boundingBox();
  near(box.height, 868);
  near(box.width, 488);
  near(box.x + box.width / 2, (1280 + 72) / 2, 60);
  // Компютер мисли Instagram: видео тоза, муаллиф дар чапи он.
  await expect(tab(page, "Following")).toBeHidden();
  await expect(button(page, "Full screen")).toHaveCount(0);
  const name = await current(page)
    .getByRole("link", { name: author.username, exact: true })
    .last()
    .boundingBox();
  expect(name.x + name.width).toBeLessThan(box.x);
  for (const reel of reels) {
    await expect(current(page)).toHaveAttribute("data-reel", reel.id);
    await expect(current(page)).toContainText(reel.caption);
    await button(page, "Next reel").click();
  }
  await expect(page.getByText("You have seen all reels")).toBeVisible();

  await openTab(page, "friends");
  await expect(
    page.getByText("Your friends have not reacted to reels yet"),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Create a reel" })).toBeVisible();
  const friend = await addAccount("friend");
  await addFollow(reader, friend);
  await addFollow(friend, reader);
  await db.like.create({ data: { postId: reels[1].id, accountId: friend.id } });
  await openTab(page, "friends");
  await expect(current(page)).toHaveAttribute("data-reel", reels[1].id);
  await expect(current(page)).toContainText(`${friend.username} reacted`);
  await playing(page);
  await shot(page, "010-AC3-friends-1280");

  await db.restriction.create({
    data: { ownerId: reader.id, targetId: author.id, mutedPosts: true },
  });
  await openTab(page, "following");
  await expect(
    page.getByText("The accounts you follow have no reels"),
  ).toBeVisible();
  await copyReel(reels[0], await addAccount("other"), { caption: "ҷаҳон" });
  await page.goto("/reels");
  await expect(current(page)).toBeVisible();
  await expect(current(page)).not.toContainText(author.username);
});

test("[010-AC4] only the visible reel plays, it repeats, and a paused one stays paused", async ({
  browser,
}) => {
  const { page } = await world(browser, 2);
  await following(page);
  await playing(page);
  await button(page, "Next reel").click();
  await expect(current(page)).toContainText("рӯз 2");
  await playing(page);
  const running = () =>
    page.evaluate(
      () =>
        [...document.querySelectorAll("video")].filter((v) => !v.paused).length,
    );
  await expect.poll(running).toBe(1);

  await film(page).evaluate((v) => (v.currentTime = v.duration - 0.3));
  await expect.poll(() => at(page), { timeout: 10_000 }).toBeLessThan(2);
  await playing(page);

  const hide = (hidden) =>
    page.evaluate((hidden) => {
      Object.defineProperty(document, "hidden", {
        configurable: true,
        get: () => hidden,
      });
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        get: () => (hidden ? "hidden" : "visible"),
      });
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);
  await hide(true);
  await paused(page);
  await hide(false);
  await playing(page);

  await page.keyboard.press("Space");
  await paused(page);
  await hide(true);
  await hide(false);
  await button(page, "Previous reel").click();
  await playing(page);
  await button(page, "Next reel").click();
  await expect(current(page)).toContainText("рӯз 2");
  await page.waitForTimeout(500);
  await paused(page);
});

test("[010-AC5] sound, time line and full screen; the sound choice stays for other reels", async ({
  browser,
}) => {
  const { page } = await world(browser, 2);
  await following(page);
  await playing(page);
  const muted = () => film(page).evaluate((v) => v.muted);
  expect(await muted()).toBe(true);
  await button(page, "Turn sound on").click();
  await expect.poll(muted).toBe(false);
  await button(page, "Next reel").click();
  await expect(current(page)).toContainText("рӯз 2");
  await expect.poll(muted).toBe(false);
  await playing(page);

  const line = current(page).getByRole("slider");
  await page.keyboard.press("Space");
  await settled(page);
  await line.click();
  await expect.poll(() => at(page)).toBeGreaterThan(2);
  expect(await at(page)).toBeLessThan(4);

  await page.keyboard.press("f");
  await expect
    .poll(() => page.evaluate(() => Boolean(document.fullscreenElement)))
    .toBe(true);
  await page.keyboard.press("f");
  await expect
    .poll(() => page.evaluate(() => Boolean(document.fullscreenElement)))
    .toBe(false);
});

test("[010-AC1] [010-AC6] on a phone: full screen, one tap pauses, two taps like, a swipe goes on", async ({
  browser,
}) => {
  const { reader, reels, page } = await world(browser, 2, {
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  await following(page);
  const box = await film(page).boundingBox();
  expect(box.width).toBe(390);
  await expect(tab(page, "Following")).toHaveAttribute("aria-pressed", "true");
  near(box.height, 844);
  expect(box.y).toBe(0);
  await playing(page);
  await shot(page, "010-AC6-phone-390");

  await page.touchscreen.tap(195, 350);
  await paused(page);
  await page.touchscreen.tap(195, 350);
  await playing(page);

  const likes = () =>
    db.like.count({ where: { postId: reels[0].id, accountId: reader.id } });
  const twice = async () => {
    await page.touchscreen.tap(195, 350);
    await page.touchscreen.tap(195, 350);
  };
  await twice();
  await expect.poll(likes).toBe(1);
  await expect(button(current(page), "Like")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.waitForTimeout(400);
  await twice();
  await page.waitForTimeout(600);
  expect(await likes()).toBe(1);
  await playing(page);

  const client = await page.context().newCDPSession(page);
  await client.send("Input.synthesizeScrollGesture", {
    x: 195,
    y: 600,
    yDistance: -500,
    speed: 2500,
  });
  await expect(current(page)).toContainText("рӯз 2");
  await playing(page);
});

test("[010-AC7] keyboard: Space, arrows, M, F and Esc; typing a comment does not trigger them", async ({
  browser,
}) => {
  const { page } = await world(browser, 2);
  await following(page);
  await playing(page);
  await page.keyboard.press("Space");
  await paused(page);
  await page.keyboard.press("Space");
  await playing(page);
  await page.keyboard.press("ArrowDown");
  await expect(current(page)).toContainText("рӯз 2");
  await page.keyboard.press("ArrowUp");
  await expect(current(page)).toContainText("рӯз 1");
  await page.keyboard.press("m");
  await expect.poll(() => film(page).evaluate((v) => v.muted)).toBe(false);
  await page.keyboard.press("m");
  await page.keyboard.press("Space");
  await paused(page);
  await film(page).evaluate((v) => (v.currentTime = 0));
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => at(page)).toBeGreaterThan(4.5);
  await page.keyboard.press("ArrowLeft");
  await expect.poll(() => at(page)).toBeLessThan(1);

  // Баъди пахши мушак ба Like ҳам Space видеоро идора мекунад.
  await button(current(page), "Like").click();
  await page.keyboard.press("Space");
  await playing(page);
  await expect(button(current(page), "Like")).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await button(current(page), "Comments").click();
  const field = page
    .getByRole("complementary", { name: "Comments" })
    .getByRole("textbox");
  await field.fill("");
  await field.pressSequentially("m f");
  await expect(field).toHaveValue("m f");
  await playing(page);
  expect(await film(page).evaluate((v) => v.muted)).toBe(true);
  await field.fill("");
  await field.blur();
  await page.keyboard.press("Escape");
  await expect(field).toHaveCount(0);
});

test("[010-AC8] the next reel loads ahead, pages come without repeats, a network error offers Retry", async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const { author, reels, page } = await world(browser, 1);
  for (let i = 1; i <= 13; i += 1)
    await copyReel(reels[0], author, {
      caption: `қисм ${i}`,
      publishedAt: new Date(Date.now() - i * 60_000),
    });
  await page.route("**/api/reels?*", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 400));
    await route.continue();
  });
  await page.goto("/reels");
  await expect(page.locator("[data-skeleton]").first()).toBeVisible();
  await following(page);
  await playing(page);
  const next = page.locator("article[data-reel]").nth(1).locator("video");
  await expect.poll(() => next.evaluate((v) => v.readyState)).toBe(4);
  expect(await page.locator("video").count()).toBe(2);

  let cut = true;
  await page.unroute("**/api/reels?*");
  await page.route(/\/api\/reels\?.*cursor=/, (route) =>
    cut ? route.abort() : route.continue(),
  );
  const seen = [];
  const end = page.getByText("You have seen all reels");
  const retry = page.getByRole("button", { name: "Try again" });
  for (let i = 0; i < 20 && !(await end.count()); i += 1) {
    // Слайди охир бо хато: Reel-и ҷорӣ нест, баъди Retry рӯйхат давом мекунад.
    if (await current(page).count()) {
      seen.push(await current(page).getAttribute("data-reel"));
      await page.keyboard.press("ArrowDown");
      await page.waitForTimeout(700);
    } else {
      // Аввал худаш чанд бор кӯшиш мекунад, баъд тугма мебарояд.
      await expect(retry).toBeVisible({ timeout: 20_000 });
      cut = false;
      await retry.click();
      await expect(current(page)).toBeVisible();
    }
  }
  expect(cut).toBe(false);
  while (await current(page).count()) {
    seen.push(await current(page).getAttribute("data-reel"));
    await page.keyboard.press("ArrowDown");
    await page.waitForTimeout(700);
  }
  expect(new Set(seen).size).toBe(14);
  await expect(end).toBeVisible();
  await button(page, "Start over").click();
  await expect(current(page)).toHaveAttribute("data-reel", seen[0]);
});

test("[010-AC9] [010-AC36] a direct link opens the same player; without the right it only says unavailable", async ({
  browser,
}) => {
  const { author, reels, page } = await world(browser, 2);
  // Пайванди кӯҳнаи пост ҳам ба ҳамин плеер меорад.
  await page.goto(`/p/${reels[1].id}`);
  await expect(page).toHaveURL(`/reels/${reels[1].id}`);
  await expect(current(page)).toHaveAttribute("data-reel", reels[1].id);
  await playing(page);
  await page.keyboard.press("ArrowDown");
  await expect(current(page)).not.toHaveAttribute("data-reel", reels[1].id);
  const id = await current(page).getAttribute("data-reel");
  await expect(page).toHaveURL(`/reels/${id}`);
  await page.reload();
  await expect(current(page)).toHaveAttribute("data-reel", id);

  const stranger = await addAccount("stranger");
  await db.account.update({
    where: { id: author.id },
    data: { visibility: "PRIVATE" },
  });
  await signIn(page, stranger.username);
  for (const path of [reels[1].id, "no-such-reel"]) {
    await page.goto(`/reels/${path}`);
    await expect(
      page.getByRole("heading", { name: "This reel is unavailable" }),
    ).toBeVisible();
  }
  await shot(page, "010-AC9-unavailable-1280");
  await page.getByRole("link", { name: "Go to Reels" }).click();
  await expect(page).toHaveURL(/\/reels/);
  const file = await page.request.get(
    reels[1].media?.[0]?.url ?? "/api/media/x",
  );
  expect([403, 404]).toContain(file.status());
  await call(page, "get", "/reels");
});
