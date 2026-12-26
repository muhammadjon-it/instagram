// Андозаҳои воқеии навори Stories, карточкаи лента ва акси паҳн дар модали пост.
import { expect, test } from "@playwright/test";
import { signIn } from "./helpers.js";
import { addAccount, addFollow, db, publish } from "./people.js";
import { button, photo, video } from "./posts.js";
import { WEB } from "./slot.js";
import { addStory, bar } from "./stories.js";

test.setTimeout(90_000);
test.afterAll(() => db.$disconnect());

const shot = (page, name) =>
  process.env.EVIDENCE &&
  page.screenshot({ path: `design/evidence/${name}.png` });
const love = async (postId) => {
  const fans = await Promise.all(
    Array.from({ length: 8 }, () => addAccount("lover")),
  );
  await db.like.createMany({
    data: fans.map(({ id }) => ({ postId, accountId: id })),
  });
  await db.comment.createMany({
    data: fans.map(({ id }) => ({ postId, authorId: id, body: "Салом" })),
  });
};
const makePost = async (browser, author, files, caption) => {
  const page = await browser.newPage({ baseURL: WEB });
  const id = await publish(page, author, files, { caption });
  await page.close();
  return id;
};

const box = (target) =>
  target.evaluate((e) => {
    const { x, y, width, height } = e.getBoundingClientRect();
    return { x, y, width, height };
  });

const shot = (page, name) =>
  process.env.EVIDENCE &&
  page.screenshot({ path: `design/evidence/${name}.png` });
const love = async (postId) => {
  const fans = await Promise.all(
    Array.from({ length: 8 }, () => addAccount("lover")),
  );
  await db.like.createMany({
    data: fans.map(({ id }) => ({ postId, accountId: id })),
  });
  await db.comment.createMany({
    data: fans.map(({ id }) => ({ postId, authorId: id, body: "Салом" })),
  });
};
const makePost = async (browser, author, files, caption) => {
  const page = await browser.newPage({ baseURL: WEB });
  const id = await publish(page, author, files, { caption });
  await page.close();
  return id;
};

test("[008-AC19] Stories row: 87px rings, 17px gap, nothing cut, no scrollbar, arrows only where there is more", async ({
  page,
}) => {
  const me = await addAccount("row");
  for (let i = 0; i < 8; i++) {
    const friend = await addAccount(`s${i}`);
    await addFollow(me, friend);
    await addStory(page, friend);
  }
  await signIn(page, me.username);
  const list = bar(page).getByRole("list");
  const rings = bar(page).locator("[data-ring]");
  const back = button(page, "Stories: back");
  const next = button(page, "Stories: forward");
  // Чанд доира дар канор нимбурида аст.
  const cut = () =>
    list.evaluate((ul) => {
      const view = ul.getBoundingClientRect();
      return [...ul.children].filter((li) => {
        const { left, right } = li.getBoundingClientRect();
        return (
          (left < view.left - 1 && right > view.left + 1) ||
          (left < view.right - 1 && right > view.right + 1)
        );
      }).length;
    });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(rings).toHaveCount(8);
  expect((await box(list)).width).toBe(607);
  const [first, second] = [await box(rings.nth(0)), await box(rings.nth(1))];
  expect([first.width, first.height]).toEqual([87, 87]);
  expect(second.x - first.x - first.width).toBe(17);
  expect(await list.evaluate((e) => e.offsetHeight - e.clientHeight)).toBe(0);
  await expect(bar(page)).toHaveCSS("border-bottom-width", "0px");
  expect(await cut()).toBe(0);
  await expect(back).toHaveCount(0);
  const arrow = await box(next);
  expect([arrow.width, arrow.height]).toEqual([24, 24]);
  await next.click();
  await expect(next).toHaveCount(0);
  await expect(back).toBeVisible();
  await expect.poll(cut).toBe(0);
  await back.click();
  await expect(back).toHaveCount(0);

  await page.setViewportSize({ width: 360, height: 800 });
  await expect.poll(async () => (await box(list)).width).toBe(295);
  expect(await cut()).toBe(0);
});

test("[design] a wide photo fills the post dialog on a low screen, no bands", async ({
  page,
}) => {
  const me = await addAccount("wide");
  await publish(page, me, [await photo(1200, 675)], {});
  await page.setViewportSize({ width: 1280, height: 585 });
  await page.goto(`/${me.username}`);
  await page.getByRole("tabpanel").getByRole("button").first().click();
  const post = page.getByRole("dialog", { name: `Post by @${me.username}` });
  const image = post
    .getByRole("group", { name: "Post files" })
    .getByRole("img");
  await expect(image).toBeVisible();
  const [frame, picture] = [await box(post), await box(image)];
  expect(picture.height).toBe(frame.height);
  expect(picture.width).toBe(frame.width - 500);
});

test("[design] post card: 470px, header over the video, counts beside the icons, sound in the corner", async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const author = await addAccount("design");
  const image = await makePost(
    browser,
    author,
    [await photo(), await photo()],
    `${"дароз ".repeat(60)}#ранг`,
  );
  const film = await makePost(browser, author, [await video()]);
  await love(film);
  const me = await addAccount("looker");
  await addFollow(me, author);
  await signIn(page, me.username);
  await page.goto("/?variant=following");
  const post = (id) => page.locator(`[data-post="${id}"]`);
  const box = (locator) => locator.boundingBox();
  const first = post(film);
  await expect(first.locator("video")).toBeVisible();
  const card = await box(first);
  expect(card.width).toBe(470);
  // Сар болои видео: канори болои видео ва корт якест.
  const media = await box(first.locator("video"));
  expect(Math.abs(media.y - card.y)).toBeLessThanOrEqual(1);
  await expect(button(first, "8 likes")).toHaveText("8");
  await expect(button(first, "View all comments (8)")).toHaveText("8");
  const sound = await box(button(first, "Turn sound on").locator("span"));
  expect(sound.width).toBe(28);
  expect(
    Math.abs(media.x + media.width - sound.x - sound.width - 13),
  ).toBeLessThanOrEqual(2);
  // Ду пахш ба видео: лайк.
  await first.locator("video").dblclick({ position: { x: 200, y: 200 } });
  await expect(button(first, "9 likes")).toBeVisible();

  const second = post(image);
  await second.scrollIntoViewIfNeeded();
  await expect(second.getByRole("button", { name: /^\d/ })).toHaveCount(0);
  const picture = await box(second.getByRole("img").first());
  const head = await box(second);
  expect(Math.abs(picture.y - head.y - 46)).toBeLessThanOrEqual(2);
  await button(second, "… more").click();
  await expect(button(second, "less")).toBeVisible();
  await expect(second.getByRole("link", { name: "#ранг" })).toBeVisible();
  await button(second, "Next").click();
  await expect(second.locator("[data-dots] span").nth(1)).toHaveClass(
    /bg-primary/,
  );
  for (const theme of ["light", "dark"])
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate((value) => {
        document.documentElement.dataset.theme = value;
      }, theme);
      await first.scrollIntoViewIfNeeded();
      // poll: баъди иваз шудани андоза саҳифа як лаҳза аз нав ҷой мегирад.
      await expect
        .poll(() =>
          page.evaluate(
            () =>
              document.documentElement.scrollWidth -
              document.documentElement.clientWidth,
          ),
        )
        .toBe(0);
      await shot(page, `home-post-${theme}-${width}`);
    }
});
