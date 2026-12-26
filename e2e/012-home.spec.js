import { expect, test } from "@playwright/test";
import { signIn } from "./helpers.js";
import { addAccount, addFollow, db, publish } from "./people.js";
import { button, cards, photo, suggested, video } from "./posts.js";
import { WEB } from "./slot.js";

test.use({ viewport: { width: 1440, height: 900 } });
test.afterAll(() => db.$disconnect());

const shot = (page, name) =>
  process.env.EVIDENCE &&
  page.screenshot({ path: `design/evidence/${name}.png` });
const follows = (from, to) =>
  db.follow.count({ where: { followerId: from.id, followingId: to.id } });
// Пости машҳур: тавсияи аввал мешавад, ҳарчанд дар база постҳои тестҳои дигар ҳастанд.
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
const fail = (route) =>
  route.fulfill({ status: 500, json: { messageKey: "errors.internal" } });
const panel = (page) => page.getByRole("region", { name: "Suggested for you" });

test("[012-AC2] [012-AC6] [012-AC7] the feed without follows: suggestion, quick Follow with a way back, Not interested", async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000);
  const author = await addAccount("fresh");
  const id = await makePost(browser, author, [await photo()], "тавсия");
  await love(id);
  const me = await addAccount("nobody");
  await signIn(page, me.username);
  await page.goto("/");
  const card = page.locator(`[data-post="${id}"]`);
  await expect(card).toBeVisible();
  await expect(cards(page)).toHaveCount(0);
  expect(await suggested(page).count()).toBeGreaterThan(0);
  await expect(card.getByText("Suggested for you")).toBeVisible();
  const top = async () => (await card.boundingBox()).y;
  const before = await top();

  let answer;
  await page.route("**/api/follows", async (route) => {
    await new Promise((resolve) => (answer = resolve));
    await fail(route);
  });
  await button(card, "Follow").click();
  // Сервер ҳанӯз ҷавоб надодааст.
  await expect(button(card, "Following")).toBeVisible();
  await expect.poll(() => Boolean(answer)).toBe(true);
  answer();
  await expect(button(card, "Follow")).toBeVisible();
  expect(await follows(me, author)).toBe(0);
  await page.unroute("**/api/follows");
  await button(card, "Follow").click();
  await expect.poll(() => follows(me, author)).toBe(1);
  await expect(button(card, "Following")).toBeVisible();
  expect(await top()).toBe(before);
  await button(card, "Following").click();
  await expect.poll(() => follows(me, author)).toBe(0);

  await button(card, "Post options").click();
  await page.getByRole("menuitem", { name: "Not interested" }).click();
  await expect(card).toHaveCount(0);
  await expect(button(page, "Undo")).toBeVisible();
  await page.reload();
  await expect(suggested(page).first()).toBeVisible();
  await expect(card).toHaveCount(0);
});

test("[012-AC1] [012-AC4] private posts only for accepted followers, suggestions between followed posts", async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000);
  const closed = await addAccount("closed", { visibility: "PRIVATE" });
  const secret = await makePost(browser, closed, [await photo()], "махфӣ");
  await love(secret);
  const me = await addAccount("reader");
  await signIn(page, me.username);
  await page.goto("/");
  await expect(suggested(page).first()).toBeVisible();
  // Ҳамаи саҳифаҳои API, на танҳо он чи дар экран аст.
  const all = async () => {
    const ids = [];
    let cursor = "";
    do {
      const res = await page.request.get(`/api/feed?cursor=${cursor}`);
      const body = await res.json();
      ids.push(...body.posts.map((post) => post.id));
      cursor = body.nextCursor;
    } while (cursor);
    expect(new Set(ids).size).toBe(ids.length);
    return ids;
  };
  expect(await all()).not.toContain(secret);
  const follow = await addFollow(me, closed, "PENDING");
  expect(await all()).not.toContain(secret);
  await db.follow.update({
    where: { id: follow.id },
    data: { status: "ACCEPTED" },
  });
  expect((await all())[0]).toBe(secret);
  await page.reload();
  await expect(cards(page)).toHaveCount(1);
  await expect(cards(page).getByText("Suggested for you")).toHaveCount(0);
  await expect(suggested(page).first()).toBeVisible();
});

test("[012-AC8] [012-AC9] right panel: 5 accounts, quick Follow, See all, hidden on small screens", async ({
  page,
}) => {
  const me = await addAccount("panel");
  const friend = await addAccount("friend");
  const near = await addAccount("near");
  await addFollow(me, friend);
  await addFollow(friend, near);
  await signIn(page, me.username);
  await page.goto("/");
  const rows = panel(page).getByRole("listitem");
  await expect(rows).toHaveCount(5);
  await expect(rows.first()).toContainText(near.username);
  await expect(rows.first()).toContainText(`Followed by ${friend.username}`);
  await expect(
    panel(page).getByText(friend.username, { exact: true }),
  ).toHaveCount(0);
  await page.route("**/api/follows", fail);
  await button(rows.first(), /^Follow/).click();
  await expect(page.locator("[role=status] > p").first()).toBeVisible();
  await expect(rows.first().getByRole("button")).toHaveText(/^Follow\b/);
  await page.unroute("**/api/follows");
  await rows.first().getByRole("button").click();
  await expect(rows.first().getByRole("button")).toHaveText(/^Following/);
  await expect.poll(() => follows(me, near)).toBe(1);
  await expect(rows).toHaveCount(5);
  await page.setViewportSize({ width: 1100, height: 800 });
  await expect(panel(page)).toBeHidden();
  await page.setViewportSize({ width: 1440, height: 900 });
  await panel(page).getByRole("link", { name: "See all" }).click();
  await expect(page).toHaveURL("/explore/people");
  await expect(
    page.getByRole("main").getByRole("listitem").first(),
  ).toBeVisible();
  // Обунашуда дигар тавсия намешавад.
  await expect(
    page.getByRole("main").getByText(near.username, { exact: true }),
  ).toHaveCount(0);
});

test("[012-AC10] post design: 470px, header over the video, counts beside the icons, sound in the corner", async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000);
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
  await page.goto("/");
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
      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <=
            document.documentElement.clientWidth,
        ),
      ).toBe(true);
      await shot(page, `home-post-${theme}-${width}`);
    }
});
