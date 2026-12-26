import { expect, test } from "@playwright/test";
import {
  addAccount,
  button,
  cards,
  closeOthers,
  feeds,
  filters,
  item,
  link,
  maker,
  openOthers,
  signIn,
  tile,
  tiles,
} from "./explore.js";

test.use({ viewport: { width: 1280, height: 900 } });
test.beforeEach(closeOthers);
test.afterAll(openOthers);

// Роҳи пурра: корбари нав → Explore → лайк → тавсияи шахсӣ → обуна → Favorites → Hide → Reset (аз spec.md).
test("[012-AC2] [012-AC10] [012-AC20] [012-AC25] [012-AC28] [012-AC31] [012-AC34] from a new account to own recommendations and back", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const cars = await maker(page, 3, { topics: ["CARS"] });
  const food = await maker(page, 3, { topics: ["FOOD"] });
  const isFood = (id) => food.posts.some((post) => post.id === id);
  const me = await addAccount("me");
  await signIn(page, me.username);
  await page.goto("/explore");
  await expect(tiles(page)).toHaveCount(6);
  // Корбари нав: дар аввал ҳарду мавзӯъ.
  const order = () =>
    tiles(page).evaluateAll((all) => all.map((one) => one.dataset.post));
  expect((await order()).slice(0, 2).filter(isFood)).toHaveLength(1);

  await link(filters(page), "Food").click();
  await expect(tiles(page)).toHaveCount(3);
  await tile(page, food.posts[2]).click();
  const dialog = page.getByRole("dialog");
  await button(dialog, "Like").click();
  await button(dialog, "Save").click();
  await expect(button(dialog, "Save")).toHaveAttribute("aria-pressed", "true");
  await button(dialog, "Follow").click();
  await expect(button(dialog, "Following")).toBeVisible();
  await page.keyboard.press("Escape");

  // Рӯйхати нав: аввал мавзӯи лайкшуда.
  await link(page.getByRole("navigation").first(), "Search").click();
  await expect(page).toHaveURL("/explore");
  await expect(tiles(page)).toHaveCount(6);
  await expect
    .poll(async () => (await order()).slice(0, 2).every(isFood))
    .toBe(true);

  await link(page.getByRole("navigation").first(), "Home").click();
  await expect(cards(page)).toHaveCount(6);
  const first = cards(page).first();
  await expect(first).toContainText(food.author.username);
  await button(first, "Post options").click();
  await item(page, "Add to favorites").click();
  await link(feeds(page), "Favorites").click();
  await expect(cards(page)).toHaveCount(3);
  await link(feeds(page), "For you").click();
  const car = page.locator(`[data-post="${cars.posts[0].id}"]`);
  await button(car, "Post options").click();
  await item(page, "Hide").click();
  await expect(car).toHaveCount(0);

  await page.goto("/settings/content");
  await button(page, "Reset recommendations").click();
  await button(page, "Reset").click();
  await button(page.getByRole("dialog"), "Reset").click();
  await expect(page.getByText("Recommendations were reset")).toBeVisible();
  // Hide ва Favorites мемонанд.
  await page.goto("/explore");
  await expect(tiles(page)).toHaveCount(5);
  await expect(tile(page, cars.posts[0])).toHaveCount(0);
  await page.goto("/?variant=favorites");
  await expect(cards(page)).toHaveCount(3);
});
