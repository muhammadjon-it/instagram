// Андозаҳои воқеии навори Stories ва акси паҳн дар модали пост.
import { expect, test } from "@playwright/test";
import { signIn } from "./helpers.js";
import { addAccount, addFollow, db, publish } from "./people.js";
import { button, photo } from "./posts.js";
import { addStory, bar } from "./stories.js";

test.setTimeout(90_000);
test.afterAll(() => db.$disconnect());

const box = (target) =>
  target.evaluate((e) => {
    const { x, y, width, height } = e.getBoundingClientRect();
    return { x, y, width, height };
  });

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
