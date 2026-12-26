import { expect, test } from "@playwright/test";
import { signIn, unique } from "./helpers.js";
import { addAccount, addFollow, db, publish } from "./people.js";
import { button, loaded, photo } from "./posts.js";
import { shot } from "./security.js";

test.use({ viewport: { width: 1280, height: 900 } });
test.afterAll(() => db.$disconnect());

const box = (page) => page.getByRole("searchbox", { name: "Search" });
const open = async (page) => {
  const me = await addAccount("seeker");
  await signIn(page, me.username);
  await page.goto("/explore");
  return me;
};
const link = (page, name) =>
  page.locator("main").getByRole("link", { name: new RegExp(name) });
const recent = (page) => page.getByRole("list", { name: "Recent searches" });

test("[007-AC17] field, clear button, Esc and back", async ({ page }) => {
  await open(page);
  await box(page).click();
  await expect(box(page)).toBeFocused();
  await expect(page.getByText("No recent searches")).toBeVisible();
  await box(page).fill("zz-nobody");
  await expect(page.getByText("Nothing found")).toBeVisible();
  await button(page, "Clear text").click();
  await expect(box(page)).toHaveValue("");
  await expect(box(page)).toBeFocused();
  await expect(page.getByText("No recent searches")).toBeVisible();
  for (const leave of [
    () => page.keyboard.press("Escape"),
    () => button(page, "Close search").click(),
  ]) {
    await box(page).click();
    await box(page).fill("zz-nobody");
    await expect(page.getByText("Nothing found")).toBeVisible();
    await leave();
    await expect(page.getByText("Nothing found")).toHaveCount(0);
    await expect(page.getByText("No recent searches")).toHaveCount(0);
    await expect(page).toHaveURL("/explore");
  }
});

test("[007-AC18] one request after a pause, a late answer changes nothing, spaces send nothing", async ({
  page,
}) => {
  const base = unique("late");
  await addAccount(`${base}_a`);
  const second = await addAccount(`${base}_b`);
  await open(page);
  const asked = [];
  let release;
  const wait = new Promise((resolve) => (release = resolve));
  await page.route("**/api/search?*", async (route) => {
    const q = new URL(route.request().url()).searchParams.get("q");
    asked.push(q);
    const response = await route.fetch();
    if (q === `${base}_a`) await wait;
    await route.fulfill({ response }).catch(() => {});
  });
  await box(page).fill("   ");
  await page.waitForTimeout(500);
  expect(asked).toEqual([]);
  await box(page).fill("");
  await box(page).pressSequentially(`${base}_a`, { delay: 20 });
  await expect.poll(() => asked).toEqual([`${base}_a`]);
  await expect(page.locator("main [data-skeleton]")).toBeVisible();
  await box(page).fill(`${base}_b`);
  await expect(link(page, second.username)).toBeVisible();
  release();
  await page.waitForTimeout(300);
  await expect(link(page, `${base}_a`)).toHaveCount(0);
  await expect(link(page, second.username)).toBeVisible();
});

test("[007-AC19] [007-AC20] [007-AC21] filters keep the text; account row and follow", async ({
  page,
}, info) => {
  const word = unique("mix");
  const author = await addAccount(word, { profile: { displayName: "Фарҳод" } });
  const friend = await addAccount("mutual");
  await addFollow(friend, author);
  const postId = await publish(page, author, [await photo()], {
    caption: `Кӯҳ ${word} #${word}`,
  });
  const me = await open(page);
  await addFollow(me, friend);
  await box(page).fill(word);
  const filters = page.getByRole("group", { name: "Filters" });
  await expect(filters.getByRole("button")).toHaveText([
    "Top",
    "Accounts",
    "Posts",
    "Reels",
    "Tags",
    "Places",
    "Audio",
  ]);
  await expect(page.locator("main h2")).toHaveText([
    "Accounts",
    "Tags",
    "Posts",
  ]);
  const row = page.getByRole("listitem").filter({ hasText: "Фарҳод" });
  await expect(row).toContainText("Followers: 1");
  await expect(row).toContainText(`Mutual friends: ${friend.username}`);
  await loaded(page);
  await shot(page, info, "007-top-1280");
  await button(row, "Follow").click();
  await expect(button(row, "Following")).toBeVisible();
  await button(filters, "Tags").click();
  await expect(box(page)).toHaveValue(word);
  await expect(page).toHaveURL(`/explore?q=${word}&type=tags`);
  await expect(link(page, `#${word}`)).toContainText("1 post");
  await expect(row).toHaveCount(0);
  await button(filters, "Posts").click();
  await page.locator("main ul button").click();
  await expect(page.getByRole("dialog")).toContainText("Кӯҳ");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  // Esc танҳо постро баст, натиҷаҳо монданд.
  await expect(box(page)).toHaveValue(word);
  await expect
    .poll(() =>
      db.searchHistory.count({ where: { kind: "POST", targetKey: postId } }),
    )
    .toBe(1);
  await button(filters, "Accounts").click();
  await box(page).fill(me.username);
  await expect(link(page, me.username)).toBeVisible();
  await expect(page.locator("main li").getByRole("button")).toHaveCount(0);
});

test("[007-AC19] a filter pressed during the pause is not lost", async ({
  page,
}) => {
  const word = unique("race");
  await addAccount(word);
  await open(page);
  await box(page).fill(word);
  // Саҳифа баъди пахш 350 мс банд аст: таймери чоп пеш аз нав шудани экран мерасад.
  await button(page, "Accounts").evaluate((element) => {
    element.click();
    const end = performance.now() + 350;
    while (performance.now() < end);
  });
  await page.waitForTimeout(500);
  await expect(page).toHaveURL(`/explore?q=${word}&type=accounts`);
  await expect(button(page, "Accounts")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("[007-AC23] the same profile in three spellings", async ({ page }) => {
  const person = await addAccount("spelled", {
    profile: { displayName: "Муҳаммадҷон Санҷишӣ" },
  });
  await open(page);
  for (const text of [
    "Муҳаммадҷон Санҷишӣ",
    "Мухаммадчон Санчиши",
    "muhammadjon sanjishi",
  ]) {
    await box(page).fill(text);
    await expect(link(page, person.username)).toContainText(
      "Муҳаммадҷон Санҷишӣ",
    );
  }
});

test("[007-AC24] [007-AC25] history: opened results, back, one removed, clear with a question", async ({
  page,
}, info) => {
  const word = unique("hist");
  const [first, second] = [
    await addAccount(`${word}_1`),
    await addAccount(`${word}_2`),
  ];
  const me = await open(page);
  await box(page).fill(word);
  await link(page, first.username).click();
  await expect(page).toHaveURL(`/${first.username}`);
  await page.goBack();
  await expect(box(page)).toHaveValue(word);
  await link(page, second.username).click();
  await expect(page).toHaveURL(`/${second.username}`);
  await signIn(page, me.username);
  await page.goto("/explore");
  await box(page).click();
  const rows = recent(page).getByRole("listitem");
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText(second.username);
  await shot(page, info, "007-history-1280");
  await link(page, first.username).click();
  await expect(page).toHaveURL(`/${first.username}`);
  await page.goto("/explore");
  await box(page).click();
  await expect(rows.first()).toContainText(first.username);
  await button(page, `Remove from history: ${first.username}`).click();
  await expect(rows).toHaveCount(1);
  await button(page, "Clear all").click();
  await button(page.getByRole("dialog"), "Cancel").click();
  await expect(rows).toHaveCount(1);
  await button(page, "Clear all").click();
  await button(page.getByRole("dialog"), "Clear all").click();
  await expect(page.getByText("No recent searches")).toBeVisible();
  expect(await db.searchHistory.count({ where: { accountId: me.id } })).toBe(0);
});

test("[007-AC29] offline: Retry keeps the text and the filter", async ({
  page,
}) => {
  const word = unique("net");
  const person = await addAccount(word);
  await open(page);
  await box(page).fill("zz-nobody");
  await button(page, "Accounts").click();
  await expect(page.getByText("Nothing found")).toBeVisible();
  await page.route("**/api/search?*", (route) =>
    route.fulfill({ status: 403, json: { messageKey: "errors.forbidden" } }),
  );
  await box(page).fill(word);
  await expect(page.locator("main p[role=alert]")).toBeVisible();
  await page.unroute("**/api/search?*");
  await button(page, "Try again").click();
  await expect(link(page, person.username)).toBeVisible();
  await expect(box(page)).toHaveValue(word);
  await expect(button(page, "Accounts")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("[007-AC29] a long list loads on scroll without repeats", async ({
  page,
}) => {
  const word = unique("long");
  const { passwordHash } = await db.account.findUnique({
    where: { id: "demo_ali" },
  });
  await db.account.createMany({
    data: Array.from({ length: 25 }, (_, i) => ({
      username: `${word}_${i}`,
      email: `${word}_${i}@example.test`,
      passwordHash,
    })),
  });
  await open(page);
  await box(page).fill(word);
  await button(page, "Accounts").click();
  const rows = page.locator("main li");
  await expect(rows.first()).toBeVisible();
  await rows.last().scrollIntoViewIfNeeded();
  await expect(rows).toHaveCount(25);
});

test("[007-AC26] hashtag page from a caption: count, grid, post, unknown tag", async ({
  page,
}, info) => {
  const tag = `Сафар${unique("t")}`;
  const author = await addAccount("tagger");
  const id = await publish(page, author, [await photo()], {
    caption: `Роҳ #${tag}`,
  });
  await db.post.create({
    data: {
      authorId: (await addAccount("hidden", { visibility: "PRIVATE" })).id,
      state: "PUBLISHED",
      publishedAt: new Date(),
      tags: { create: { tag: tag.toLowerCase() } },
    },
  });
  await open(page);
  await page.goto(`/p/${id}`);
  await page.getByRole("link", { name: `#${tag}` }).click();
  await expect(page.locator("h1")).toHaveText(`#${tag.toLowerCase()}`);
  await expect(page.getByText("1 post", { exact: true })).toBeVisible();
  await expect(page.locator("main ul button")).toHaveCount(1);
  await loaded(page);
  await shot(page, info, "007-tag-1280");
  await page.locator("main ul button").click();
  await expect(page.getByRole("dialog")).toContainText("Роҳ");
  await page.goto("/tags/нестдарҷаҳон");
  await expect(
    page.getByText("No posts available for this hashtag"),
  ).toBeVisible();
});
