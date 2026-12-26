import { expect, test } from "@playwright/test";
import { signIn } from "./helpers.js";
import { addAccount, addFollow, db, publish } from "./people.js";
import { button, cards, photo } from "./posts.js";
import { WEB } from "./slot.js";

test.use({ viewport: { width: 1280, height: 900 } });
test.afterAll(() => db.$disconnect());

let author;
let postId;
test.beforeAll(async ({ browser }) => {
  author = await addAccount("liked");
  const page = await browser.newPage({ baseURL: WEB });
  postId = await publish(page, author, [await photo()], { caption: "салом" });
  await page.close();
});
test.beforeEach(async () => {
  await db.like.deleteMany({ where: { postId } });
  await db.post.update({
    where: { id: postId },
    data: { likesHidden: false },
  });
});

const open = async (page, path = "/?variant=following") => {
  const reader = await addAccount("liker");
  await addFollow(reader, author);
  await signIn(page, reader.username);
  await page.goto(path);
  return { card: cards(page).first(), reader };
};
const heart = (card) => button(card, "Like");
// Бе лайк дар паҳлӯи дил рақам нест.
const count = (card) => card.getByRole("button", { name: /^\d+ likes?$/ });
const state = (card) => heart(card).getAttribute("aria-pressed");
const likes = () => db.like.count({ where: { postId } });

test("[006-AC1] like and unlike stay after reload, in the feed and on the post page", async ({
  page,
}) => {
  const { card } = await open(page);
  await expect(count(card)).toHaveCount(0);
  await heart(card).click();
  await expect(button(card, "1 like")).toBeVisible();
  expect(await state(card)).toBe("true");
  await expect.poll(likes).toBe(1);
  await page.reload();
  await expect(button(card, "1 like")).toBeVisible();
  await page.goto(`/p/${postId}`);
  expect(await state(card)).toBe("true");
  await heart(card).click();
  await expect(count(card)).toHaveCount(0);
  await expect.poll(likes).toBe(0);
});

test("[006-AC2] two quick taps show the heart and never take the like away", async ({
  page,
}) => {
  const { card } = await open(page);
  const image = card.getByRole("img", { name: "Photo by" });
  await image.click();
  await page.waitForTimeout(500);
  await image.click();
  await expect(card.locator("[data-heart]")).toHaveCount(0);
  expect(await state(card)).toBe("false");
  for (let i = 0; i < 2; i += 1) {
    await page.waitForTimeout(400);
    await image.dblclick();
    await expect(card.locator("[data-heart]")).toBeVisible();
    await expect(button(card, "1 like")).toBeVisible();
    await expect(card.locator("[data-heart]")).toHaveCount(0);
  }
  await expect.poll(likes).toBe(1);
});

test("[006-AC3] five quick clicks end in the last chosen state", async ({
  page,
}) => {
  const { card } = await open(page);
  let last = 0;
  await page.route("**/api/likes", async (route) => {
    last = Infinity;
    await new Promise((resolve) => setTimeout(resolve, 200));
    await route.fulfill({ response: await route.fetch() });
    last = Date.now();
  });
  for (let i = 0; i < 5; i += 1) await heart(card).click();
  await expect(button(card, "1 like")).toBeVisible();
  // Ҳамаи дархостҳо тамом шуданд: 700 мс дархости нав нест.
  await expect.poll(() => last && Date.now() - last > 700).toBe(true);
  expect(await likes()).toBe(1);
  await expect(button(card, "1 like")).toBeVisible();
});

test("[006-AC4] a failed like returns the old state and explains why", async ({
  page,
}) => {
  const { card } = await open(page);
  await page.route("**/api/likes", (route) =>
    route.fulfill({
      status: 500,
      json: { code: "INTERNAL_ERROR", messageKey: "errors.internal" },
    }),
  );
  await heart(card).click();
  await expect(count(card)).toHaveCount(0);
  await expect(heart(card)).toHaveAttribute("aria-pressed", "false");
  // Ҳар хато паёми худро дорад.
  const toasts = page.locator("[role=status] > p", { hasText: "Couldn't" });
  await expect(toasts).toHaveCount(1);
  await expect(toasts).toHaveCount(0, { timeout: 7000 });
  await page.unroute("**/api/likes");
  await page.context().setOffline(true);
  await heart(card).click();
  await expect(toasts).toHaveCount(1);
  await expect(heart(card)).toHaveAttribute("aria-pressed", "false");
  await page.context().setOffline(false);
  await heart(card).click();
  await expect(button(card, "1 like")).toBeVisible();
  // Лайки дар роҳмонда набояд ба тести навбатӣ гузарад.
  await expect.poll(likes).toBe(1);
});

test("[006-AC5] [006-AC14] people who liked: Skeleton, Retry, link to the profile", async ({
  page,
}) => {
  const fan = await addAccount("fan", { profile: { displayName: "Фан" } });
  await db.like.create({ data: { postId, accountId: fan.id } });
  const { card } = await open(page);
  let answer;
  await page.route("**/api/likes?*", async (route) => {
    await new Promise((resolve) => (answer = resolve));
    await route.fulfill({
      status: 403,
      json: { messageKey: "errors.forbidden" },
    });
  });
  await button(card, "1 like").click();
  const dialog = page.getByRole("dialog", { name: "Likes" });
  await expect(dialog.locator("[data-skeleton]")).toBeVisible();
  answer();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await page.unroute("**/api/likes?*");
  await button(dialog, "Try again").click();
  await expect(dialog.getByText("Фан")).toBeVisible();
  await dialog.getByText(fan.username).click();
  await expect(page).toHaveURL(`/${fan.username}`);
  await expect(dialog).toHaveCount(0);
});

test("[006-AC39] the author sees a hidden count, others only like", async ({
  page,
}) => {
  await db.post.update({ where: { id: postId }, data: { likesHidden: true } });
  const { card } = await open(page, `/p/${postId}`);
  await heart(card).click();
  await expect.poll(likes).toBe(1);
  await expect(count(card)).toHaveCount(0);
  await signIn(page, author.username);
  await page.goto(`/p/${postId}`);
  await button(card, "1 like").click();
  await expect(page.getByRole("dialog").getByRole("listitem")).toHaveCount(1);
});
