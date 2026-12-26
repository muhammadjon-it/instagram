import { expect, test } from "@playwright/test";
import {
  addAccount,
  addBusiness,
  addFollow,
  button,
  cards,
  db,
  fill,
  photo,
  publish,
  signIn,
  video,
  viewsOf,
} from "./business.js";
import { film } from "./posts.js";
import { addStory } from "./stories.js";

test.afterAll(() => db.$disconnect());

const people = async () => {
  const [author, fan] = [await addAccount("maker"), await addAccount("fan")];
  await addFollow(fan, author);
  return [author, fan];
};
const card = (page, id) => page.locator(`[data-post="${id}"]`);
const settle = (page) => page.waitForTimeout(1500);

test("[011-AC10] a photo counts after a second on the screen, once per appearance; a quick pass does not", async ({
  page,
}) => {
  const [author, fan] = await people();
  const id = await publish(page, author, [await photo()], { caption: "one" });
  await fill(author, id, 4);
  const last = await db.post.findFirst({
    where: { authorId: author.id },
    orderBy: { publishedAt: "asc" },
  });
  await page.goto("about:blank");
  await page.context().clearCookies();
  await signIn(page, fan.username);
  await page.goto("/?variant=following");
  await expect(cards(page)).toHaveCount(5);
  await expect.poll(() => viewsOf(id)).toBe(1);
  await settle(page);
  expect(await viewsOf(id)).toBe(1); // то дар экран аст, такрор нест

  // Каме ҳаракат: пост пурра нарафт, пас ҳамон намоиш аст.
  await page.mouse.wheel(0, 150);
  await settle(page);
  await page.mouse.wheel(0, -150);
  await settle(page);
  expect(await viewsOf(id)).toBe(1);

  await card(page, last.id).scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect.poll(() => viewsOf(id)).toBe(2);
  expect(await viewsOf(last.id)).toBe(0);
});

test("[011-AC11] a carousel is one view for all slides, a video counts every start and repeat", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const [author, fan] = await people();
  const carousel = await publish(
    page,
    author,
    [await photo(), await photo(), await video()],
    { caption: "carousel" },
  );
  const short = await film(
    "-f lavfi -i testsrc=s=320x320:r=10:d=2 -pix_fmt yuv420p -c:v libx264",
  );
  const single = await publish(page, author, [{ ...short, durationMs: 2000 }], {
    caption: "video",
  });
  await page.goto("about:blank");
  await page.context().clearCookies();
  await signIn(page, fan.username);
  await page.goto(`/p/${carousel}`);
  await expect.poll(() => viewsOf(carousel)).toBe(1);
  await button(page, "Next").click();
  await settle(page);
  await button(page, "Next").click();
  await page.waitForTimeout(5000); // видеои 4-сонияӣ дар карусел такрор мешавад
  expect(await viewsOf(carousel)).toBe(1);

  await page.goto(`/p/${single}`);
  await expect.poll(() => viewsOf(single), { timeout: 10_000 }).toBe(3);
  await button(page, "Pause").click();
  const paused = await viewsOf(single);
  await button(page, "Play").click();
  await page.waitForTimeout(300);
  // Давом баъди таваққуф тамошои нав нест.
  expect(await viewsOf(single)).toBeLessThanOrEqual(paused + 1);
  const full = await db.postView.findFirst({
    where: { postId: single },
    orderBy: { createdAt: "asc" },
  });
  expect(full.completed).toBe(true);
});

test("[011-AC10] [011-AC13] the window over the profile grid counts too, the author's own visit does not", async ({
  page,
}) => {
  const [author, fan] = await people();
  const id = await publish(page, author, [await photo()], { caption: "grid" });
  const open = async () => {
    await page.goto(`/${author.username}`);
    await page
      .getByRole("tabpanel")
      .getByRole("listitem")
      .first()
      .locator("a, button")
      .first()
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await settle(page);
  };
  await open();
  expect(await viewsOf(id)).toBe(0);
  await page.goto("about:blank");
  await page.context().clearCookies();
  await signIn(page, fan.username);
  await open();
  expect(await viewsOf(id)).toBe(1);
});

test("[011-AC26] a failed view record does not disturb the feed", async ({
  page,
}) => {
  const [author, fan] = await people();
  await publish(page, author, [await photo()], { caption: "calm" });
  await page.goto("about:blank");
  await page.context().clearCookies();
  await signIn(page, fan.username);
  let asked = 0;
  await page.route("**/api/posts/*/views", (route) => {
    asked += 1;
    return route.fulfill({ status: 500, json: { code: "INTERNAL" } });
  });
  await page.goto("/?variant=following");
  await expect.poll(() => asked).toBe(1);
  await expect(cards(page)).toHaveCount(1);
  await expect(page.locator("p[role=alert]")).toHaveCount(0);
  await button(cards(page).first(), "Like").click();
  await expect(button(cards(page).first(), "Like")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("[011-AC19] every opening of a Business profile is a visit", async ({
  page,
}) => {
  const [me, fan] = [await addBusiness("store"), await addAccount("guest")];
  const visits = () => db.profileView.count({ where: { profileId: me.id } });
  await signIn(page, me.username);
  await page.goto(`/${me.username}`);
  await expect(page.getByRole("tab").first()).toBeVisible();
  await page.goto("about:blank");
  await page.context().clearCookies();
  await signIn(page, fan.username);
  for (const count of [1, 2]) {
    await page.goto(`/${me.username}`);
    await expect.poll(visits).toBe(count);
  }
  await button(page, "Follow").click();
  await expect(button(page, "Following")).toBeVisible();
  await page.waitForTimeout(500);
  expect(await visits()).toBe(2); // нав шудани маълумот дидани нав нест
});

test("[011-AC12] every opening of a Story counts, the owner sees each viewer once", async ({
  page,
}) => {
  const [author, fan] = await people();
  const { id } = await addStory(page, author);
  await page.goto("about:blank");
  await page.context().clearCookies();
  await signIn(page, fan.username);
  for (const count of [1, 2]) {
    await page.goto(`/stories/${author.username}/${id}`);
    await expect
      .poll(() => db.storyOpen.count({ where: { storyId: id } }))
      .toBe(count);
  }
  expect(await db.storyView.count({ where: { storyId: id } })).toBe(1);
});
