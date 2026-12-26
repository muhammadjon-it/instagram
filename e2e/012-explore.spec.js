import { expect, test } from "@playwright/test";
import {
  addAccount,
  button,
  cards,
  closeOthers,
  copyPost,
  copyReel,
  db,
  film,
  filters,
  grid,
  link,
  loaded,
  maker,
  openOthers,
  photo,
  publish,
  publishReel,
  shot,
  signIn,
  tile,
  tiles,
  visitor,
} from "./explore.js";

test.use({ viewport: { width: 1280, height: 900 } });
test.beforeEach(closeOthers);
test.afterAll(openOthers);

const like = (post, account) =>
  db.like.create({ data: { postId: post.id, accountId: account.id } });
const top = async (locator) =>
  Math.round((await locator.boundingBox())?.y ?? Infinity);
const near = (locator, value) =>
  expect
    .poll(async () => Math.abs((await top(locator)) - value))
    .toBeLessThan(5);

test("[012-AC18] [012-AC19] the grid has a large tile, marks and counts on hover and focus", async ({
  page,
}) => {
  const { author, posts } = await maker(page, 9);
  const many = {
    id: await publish(page, author, [await photo(), await photo()], {
      caption: "ду акс",
    }),
  };
  const video = {
    id: await publish(
      page,
      author,
      [await film("-f lavfi -i testsrc=s=320x400:r=10:d=4 -pix_fmt yuv420p")],
      { caption: "видео" },
    ),
  };
  const reel = await publishReel(page, author, { caption: "Reel" });
  const fan = await addAccount("fan");
  await like(posts[4], fan);
  await db.comment.create({
    data: { postId: posts[4].id, authorId: fan.id, body: "зебо" },
  });
  const secret = posts[5];
  await db.post.update({
    where: { id: secret.id },
    data: { likesHidden: true },
  });
  const viewer = await addAccount("viewer");
  await signIn(page, viewer.username);
  await page.goto("/explore");
  await expect(tiles(page)).toHaveCount(12);
  // Аз нӯҳ нашри аввал машҳуртаринаш калон аст.
  const large = await tile(page, posts[4]).boundingBox();
  const small = await tile(page, posts[0]).boundingBox();
  expect(large.width).toBeGreaterThan(small.width * 1.9);
  expect(large.height).toBeGreaterThan(small.height * 1.9);
  await expect(
    tile(page, many).getByRole("img", { name: "Several files" }),
  ).toBeVisible();
  await expect(
    tile(page, video).getByRole("img", { name: "Video" }),
  ).toBeVisible();
  await expect(
    tile(page, reel).getByRole("img", { name: "Reel" }),
  ).toBeVisible();
  // Видео пеш аз кушодан бор намешавад.
  await expect(grid(page).locator("video")).toHaveCount(0);
  await loaded(page);
  await shot(page, "012-AC18-grid");

  const counts = tile(page, posts[4]).getByText("1 like");
  const veil = tile(page, posts[4]).locator("a > span").last();
  await expect(veil).toHaveCSS("opacity", "0");
  await tile(page, posts[4]).hover();
  await expect(veil).toHaveCSS("opacity", "1");
  await expect(counts).toBeAttached();
  await shot(page, "012-AC19-hover");
  await tile(page, secret).hover();
  await expect(tile(page, secret).getByText(/like/)).toHaveCount(0);
  await page.mouse.move(0, 0);
  await expect(veil).toHaveCSS("opacity", "0");
  await tile(page, posts[4]).getByRole("link").focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(veil).toHaveCSS("opacity", "1");
});

test("[012-AC20] [012-AC41] on a computer a post opens over the grid with Follow, Next and Previous", async ({
  page,
}) => {
  const { author } = await maker(page, 30, { topics: ["FOOD"] });
  const viewer = await addAccount("viewer");
  await signIn(page, viewer.username);
  await page.goto("/explore?filter=FOOD");
  await expect(tiles(page)).toHaveCount(18);
  const fail = /\/api\/explore\?.*cursor=/;
  await page.route(fail, (route) => route.abort());
  await tiles(page).last().scrollIntoViewIfNeeded();
  await expect(button(page, "Try again")).toBeVisible({ timeout: 15_000 });
  await expect(tiles(page)).toHaveCount(18);
  await page.unroute(fail);
  await button(page, "Try again").click();
  await expect(tiles(page)).toHaveCount(30);
  const ids = await tiles(page).evaluateAll((all) =>
    all.map((one) => one.dataset.post),
  );
  expect(new Set(ids).size).toBe(30);

  const second = tile(page, { id: ids[12] });
  await second.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const before = await top(second);
  await second.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText(author.username);
  await button(dialog, "Follow").click();
  await expect(button(dialog, "Following")).toBeVisible();
  await page.waitForLoadState("networkidle");
  await shot(page, "012-AC20-dialog");
  const opened = page.waitForResponse(`**/api/posts/${ids[13]}`);
  await button(dialog, "Next post").click();
  await opened;
  await button(dialog, "Previous post").click();
  await expect(button(dialog, "Like")).toBeVisible();
  await button(dialog, "Like").click();
  await expect(button(dialog, "Like")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL("/explore?filter=FOOD");
  await near(second, before);
  expect(
    await db.like.count({
      where: { postId: ids[12], accountId: viewer.id },
    }),
  ).toBe(1);
});

test("[012-AC21] a Reel opens in the player and Back returns to its place", async ({
  page,
}) => {
  const { author } = await maker(page, 1);
  const reel = await publishReel(page, author, { caption: "Reel" });
  for (let i = 0; i < 20; i += 1)
    await copyReel(reel, author, {
      publishedAt: new Date(Date.now() - (i + 1) * 60_000),
    });
  await signIn(page, (await addAccount("viewer")).username);
  await page.goto("/explore?filter=reels");
  await expect(tiles(page)).toHaveCount(18);
  const one = tiles(page).nth(14);
  await one.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const before = await top(one);
  const id = await one.getAttribute("data-post");
  await one.click();
  await expect(page).toHaveURL(`/reels/${id}`);
  await expect(page.locator("article video").first()).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL("/explore?filter=reels");
  await near(tile(page, { id }), before);
});

test("[012-AC22] on a phone a post opens on its own page, double tap likes, Back returns", async ({
  page,
  browser,
}) => {
  await maker(page, 18);
  const viewer = await addAccount("viewer");
  const phone = await visitor(browser, viewer, {
    viewport: { width: 375, height: 700 },
    hasTouch: true,
    isMobile: true,
  });
  await phone.goto("/explore");
  await expect(tiles(phone)).toHaveCount(18);
  await loaded(phone);
  await shot(phone, "012-AC22-phone");
  const one = tiles(phone).nth(13);
  await one.scrollIntoViewIfNeeded();
  await phone.waitForTimeout(300);
  const before = await top(one);
  const id = await one.getAttribute("data-post");
  await one.tap();
  await expect(phone).toHaveURL(`/p/${id}`);
  const image = cards(phone).first().locator("img").last();
  await image.tap();
  await image.tap();
  await expect.poll(() => db.like.count({ where: { postId: id } })).toBe(1);
  await button(cards(phone).first(), "Save").tap();
  await expect(button(cards(phone).first(), "Save")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(
    cards(phone)
      .first()
      .getByRole("button", { name: /share|send/i }),
  ).toBeVisible();
  await phone.goBack();
  await expect(phone).toHaveURL("/explore");
  await near(tile(phone, { id }), before);
  await phone.context().close();
});

test("[012-AC23] [012-AC29] filters live in the address and never show the old result", async ({
  page,
}) => {
  const { posts, author } = await maker(page, 2, { topics: ["TRAVEL"] });
  const reel = await publishReel(page, author, { caption: "Reel" });
  await signIn(page, (await addAccount("viewer")).username);
  await page.goto("/explore");
  await expect(tiles(page)).toHaveCount(3);
  await expect(filters(page).getByRole("link")).toHaveCount(18);
  let release;
  const gate = new Promise((resolve) => (release = resolve));
  await page.route(/filter=reels/, async (route) => {
    await gate;
    await route.continue();
  });
  await link(filters(page), "Reels").click();
  await expect(page).toHaveURL("/explore?filter=reels");
  await expect(page.locator("main [data-skeleton]")).toBeVisible();
  await expect(tiles(page)).toHaveCount(0);
  await shot(page, "012-AC41-skeleton");
  release();
  await expect(tiles(page)).toHaveCount(1);
  await expect(tile(page, reel)).toBeVisible();
  await link(filters(page), "Travel").click();
  await expect(tiles(page)).toHaveCount(2);
  await page.reload();
  await expect(link(filters(page), "Travel")).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(tile(page, posts[1])).toBeVisible();
  await page.goBack();
  await expect(link(filters(page), "Reels")).toHaveAttribute(
    "aria-current",
    "page",
  );
  // Баъди навсозӣ «Бозгашт» саҳифаро аз сервер мегирад.
  await page.waitForLoadState("networkidle");
  await link(filters(page), "Nature").click();
  await expect(page.getByText("There are no posts here yet")).toBeVisible();
  await shot(page, "012-AC29-empty");
  await button(page.getByRole("main"), "Search").click();
  await expect(page.getByRole("searchbox")).toBeFocused();
  // Баъди ҷустуҷӯ ҳамон филтр мемонад.
  await page.getByRole("searchbox").fill(author.username);
  await expect(page).toHaveURL(/q=/);
  await expect(grid(page)).toHaveCount(0);
  await page.getByRole("searchbox").fill("");
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL("/explore?filter=NATURE");
});

test("[012-AC24] a post gets up to three topics and lands in the category", async ({
  page,
}) => {
  const author = await addAccount("cook");
  await signIn(page, author.username);
  await page.goto("/create/post");
  const dialog = page.getByRole("dialog");
  await dialog.locator("input[type=file]").setInputFiles(await photo());
  for (let step = 0; step < 2; step += 1) await button(dialog, "Next").click();
  for (const name of ["Food", "Travel", "Music"])
    await button(dialog, name).click();
  await expect(button(dialog, "Sports")).toBeDisabled();
  await button(dialog, "Music").click();
  await expect(button(dialog, "Food")).toHaveAttribute("aria-pressed", "true");
  await shot(page, "012-AC24-topics");
  await button(dialog, "Publish").click();
  await expect
    .poll(() =>
      db.postTopic
        .findMany({ where: { post: { authorId: author.id } } })
        .then((rows) => rows.map(({ topic }) => topic).sort()),
    )
    .toEqual(["FOOD", "TRAVEL"]);
  await expect
    .poll(() =>
      db.post.count({ where: { authorId: author.id, state: "PUBLISHED" } }),
    )
    .toBe(1);
  await signIn(page, (await addAccount("viewer")).username);
  await page.goto("/explore?filter=FOOD");
  await expect(tiles(page)).toHaveCount(1);
});

test("[012-AC42] [012-AC30] another account never sees the lists of the first one", async ({
  page,
}) => {
  const { posts } = await maker(page, 3);
  const one = await addAccount("one");
  const two = await addAccount("two");
  await signIn(page, one.username);
  await page.goto("/explore");
  await expect(tiles(page)).toHaveCount(3);
  await tile(page, posts[1]).click();
  const dialog = page.getByRole("dialog");
  await button(dialog, "Post options").click();
  await page.getByRole("menuitem", { name: "Not interested" }).click();
  await expect(
    dialog.getByText("You will see fewer posts like this"),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(button(tile(page, posts[1]), "Undo")).toBeVisible();
  await shot(page, "012-AC30-tile");
  await page.reload();
  await expect(tiles(page)).toHaveCount(2);
  await page.goto("about:blank");
  await signIn(page, two.username);
  await page.goto("/explore");
  await expect(tiles(page)).toHaveCount(3);
  // Нашри худӣ дар Explore нест.
  await copyPost(posts[0], two);
  await page.reload();
  await expect(tiles(page)).toHaveCount(3);
});
