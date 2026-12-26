import { expect, test } from "@playwright/test";
import { signIn } from "./helpers.js";
import { addAccount, db } from "./people.js";
import { button, cards, film, photo } from "./posts.js";

const thumbs = (page) => page.locator("[data-file]");
const caption = (page) => page.getByLabel("Caption", { exact: true });
const choose = (page, files) =>
  page.locator("input[type=file]").setInputFiles(files);
const count = (me) => db.post.count({ where: { authorId: me.id } });
const open = async (page) => {
  const me = await addAccount("detail");
  await signIn(page, me.username);
  await page.goto("/create/post");
  await expect(button(page, "Choose files")).toBeVisible();
  return me;
};
// Меню Create → Post: ҳамон роҳе, ки корбар меравад.
const openMenu = async (page) => {
  await page
    .getByRole("navigation", { name: "Main menu" })
    .getByRole("button", { name: "Create" })
    .click();
  await page.getByRole("menuitem", { name: "Post", exact: true }).click();
};
const held = () => {
  let release;
  const gate = new Promise((resolve) => (release = resolve));
  return { gate, release };
};
const warns = (page) =>
  page.evaluate(() => {
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  });

test.use({ viewport: { width: 1280, height: 900 } });
test.afterAll(() => db.$disconnect());

test("[004-AC1] [002-AC23] Create → Post in the menu opens the dialog, a file can be dropped anywhere on it", async ({
  page,
}) => {
  await open(page);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  for (const width of [1280, 400]) {
    await page.setViewportSize({ width, height: 900 });
    await openMenu(page);
    await expect(button(page, "Choose files")).toBeVisible();
    if (width === 400) break;
    await page.keyboard.press("Escape");
  }
  const { buffer } = await photo(40, 40);
  const data = await page.evaluateHandle(
    (bytes) => {
      const transfer = new DataTransfer();
      transfer.items.add(
        new File([new Uint8Array(bytes)], "top.jpg", { type: "image/jpeg" }),
      );
      return transfer;
    },
    [...buffer],
  );
  await page
    .getByRole("heading", { name: "New post" })
    .dispatchEvent("drop", { dataTransfer: data });
  await expect(thumbs(page)).toHaveCount(1);
});

test("[004-AC2] [004-AC3] the browser checks size and duration and keeps the first 20", async ({
  page,
}) => {
  await open(page);
  const long = await film(
    "-f lavfi -i color=s=16x16:r=1:d=660 -pix_fmt yuv420p -c:v libx264",
  );
  await choose(page, [
    {
      name: "big.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.alloc(20_000_001),
    },
    { ...long, name: "long.mp4" },
    await photo(40, 40, "ok.jpg"),
  ]);
  await expect(page.getByText("big.jpg: the limit is 20 MB")).toBeVisible();
  await expect(
    page.getByText("long.mp4: a video can be up to 10 minutes"),
  ).toBeVisible();
  await expect(thumbs(page)).toHaveCount(1);
  await button(page, "Remove file").click();
  const one = await photo(40, 40);
  await choose(
    page,
    Array.from({ length: 21 }, (_, i) => ({ ...one, name: `${i}.jpg` })),
  );
  await expect(thumbs(page)).toHaveCount(20);
  await expect(thumbs(page).first()).toHaveAttribute("aria-label", /: 0\.jpg$/);
  await expect(thumbs(page).last()).toHaveAttribute("aria-label", /: 19\.jpg$/);
});

test("[004-AC5] every ratio, Original follows the first file", async ({
  page,
}) => {
  await open(page);
  await choose(page, [
    await photo(300, 200, "wide.jpg"),
    await photo(200, 200, "square.jpg"),
    await photo(100, 400, "tall.jpg"),
  ]);
  await expect(thumbs(page)).toHaveCount(3);
  const frame = page.getByRole("group", { name: /^Frame/ });
  const ratio = (value) =>
    expect
      .poll(async () => {
        const { width, height } = await frame.boundingBox();
        return width / height;
      })
      .toBeCloseTo(value, 1);
  await ratio(1.5);
  for (const [name, value] of [
    ["4:5", 0.8],
    ["16:9", 16 / 9],
    ["1:1", 1],
    ["Original", 1.5],
  ]) {
    await button(page, name).click();
    await ratio(value);
  }
  await button(page, "Remove file").click();
  await ratio(1);
  await button(page, "Remove file").click();
  await ratio(0.8);
});

test("[004-AC7] discard while the last file arrives makes no post and clears the files", async ({
  page,
}) => {
  const me = await open(page);
  expect(await warns(page)).toBe(false);
  await choose(page, [await photo()]);
  await expect(thumbs(page)).toHaveCount(1);
  expect(await warns(page)).toBe(true);
  await button(page, "Next").click();
  await button(page, "Next").click();
  const { gate, release } = held();
  await page.route("**/content", async (route) => {
    await gate;
    await route.continue().catch(() => {});
  });
  await button(page, "Publish").click();
  await expect(page.getByRole("progressbar")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(button(page, "Discard")).toBeVisible();
  const sent = page.waitForResponse("**/content");
  release();
  await sent;
  await page.waitForTimeout(500);
  await button(page, "Discard").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.waitForTimeout(500);
  expect(await count(me)).toBe(0);
  await openMenu(page);
  await expect(button(page, "Choose files")).toBeVisible();
  await expect(thumbs(page)).toHaveCount(0);
});

test("[004-AC7] [004-AC9] closing while the post is being created loses nothing", async ({
  page,
}) => {
  const me = await open(page);
  await choose(page, [await photo()]);
  await button(page, "Next").click();
  await button(page, "Next").click();
  await caption(page).fill("матн");
  let { gate, release } = held();
  let lost = true;
  await page.route("**/api/posts", async (route) => {
    await gate;
    if (lost) await route.abort();
    else await route.continue();
  });
  await button(page, "Publish").click();
  await expect(page.getByText("Publishing", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  release();
  // Нашр нашуд: равзана бо ҳамон файл ва матн бармегардад.
  await expect(button(page, "Try again")).toBeVisible();
  expect(await count(me)).toBe(0);
  lost = false;
  ({ gate, release } = held());
  await button(page, "Try again").click();
  await expect(page.getByText("Publishing", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  release();
  await expect.poll(() => count(me)).toBe(1);
  await page.waitForTimeout(500);
  await openMenu(page);
  await expect(button(page, "Choose files")).toBeVisible();
  const post = await db.post.findFirst({ where: { authorId: me.id } });
  expect(post.caption).toBe("матн");
});

test("[004-AC8] the percent grows while the file is sent", async ({ page }) => {
  await open(page);
  await choose(page, [await photo(1400, 1400)]);
  await button(page, "Next").click();
  await button(page, "Next").click();
  const client = await page.context().newCDPSession(page);
  await client.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 0,
    downloadThroughput: -1,
    uploadThroughput: 400_000,
  });
  await button(page, "Publish").click();
  const percent = async () =>
    Number(await page.getByRole("progressbar").getAttribute("aria-valuenow"));
  await expect.poll(percent, { intervals: [50] }).toBeGreaterThan(0);
  const first = await percent();
  expect(first).toBeLessThan(100);
  await expect.poll(percent, { intervals: [50] }).toBeGreaterThan(first);
  await expect(page.getByText("The post is published")).toBeVisible({
    timeout: 15_000,
  });
});

test("[004-AC9] a file the server refused can be removed, the rest keeps order and crop", async ({
  page,
}) => {
  const me = await open(page);
  await choose(page, [
    await photo(300, 200, "a.jpg"),
    await photo(300, 200, "bad.jpg"),
    await photo(300, 200, "c.jpg"),
  ]);
  await expect(thumbs(page)).toHaveCount(3);
  await thumbs(page).nth(2).click();
  await page.getByLabel("Zoom").fill("2");
  await button(page, "Move earlier").click();
  await button(page, "Move earlier").click();
  await button(page, "Next").click();
  await button(page, "Next").click();
  // Тартиб: c, a, bad. Файли сеюмро сервер рад мекунад.
  let started = 0;
  await page.route("**/content", (route) =>
    ++started === 3
      ? route.fulfill({
          status: 400,
          json: { code: "MEDIA_INVALID", messageKey: "errors.mediaInvalid" },
        })
      : route.continue(),
  );
  await button(page, "Publish").click();
  await expect(page.getByText(/^bad\.jpg:/)).toBeVisible();
  await expect(button(page, "Try again")).toBeDisabled();
  await button(page, "Remove file").click();
  await button(page, "Try again").click();
  await expect(page.getByText("The post is published")).toBeVisible();
  expect(started).toBe(3);
  const post = await db.post.findFirst({
    where: { authorId: me.id },
    include: { media: { orderBy: { position: "asc" } } },
  });
  expect(post.media.map((m) => m.cropZoom)).toEqual([2, 1]);
});

test("[004-AC10] [004-AC28] an unfinished post: strip and page for the author, nothing for others", async ({
  page,
}) => {
  const me = await open(page);
  await choose(page, [await photo()]);
  await button(page, "Next").click();
  await button(page, "Next").click();
  await button(page, "Publish").click();
  await expect(page.getByText("The post is published")).toBeVisible();
  const { id } = await db.post.findFirst({ where: { authorId: me.id } });
  const set = (state) => db.post.update({ where: { id }, data: { state } });
  await set("PROCESSING");
  await page.goto("/?variant=following");
  const strip = page.getByText("Your post is being processed");
  await expect(strip).toBeVisible();
  await set("PUBLISHED");
  await expect(strip).toHaveCount(0);
  await set("PROCESSING");
  await page.goto(`/p/${id}`);
  await expect(cards(page)).toContainText("Your post is being processed");
  const other = await addAccount("other");
  await signIn(page, other.username);
  await page.goto(`/p/${id}`);
  await expect(page.getByText("This post isn't available")).toBeVisible();
  await page.goto("/?variant=following");
  await expect(page.getByText("No posts yet")).toBeVisible();
  await expect(strip).toHaveCount(0);
});
