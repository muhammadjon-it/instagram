import { mkdtemp, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { makeImage, makeVideo } from "../server/tests/helpers/env.js";
import { signIn } from "./helpers.js";
import { addAccount, addFollow, db, publish } from "./people.js";

const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
const photo = async (name) => ({
  name,
  mimeType: "image/jpeg",
  buffer: await makeImage(300, 200),
});
const centre = async (target) => {
  const { x, y, width, height } = await target.boundingBox();
  return { x: x + width / 2, y: y + height / 2, width };
};
// Ангушти воқеӣ: Chrome худаш pointer ва scroll-ро аз он месозад.
async function drag(page, from, to) {
  const client = await page.context().newCDPSession(page);
  const send = (type, touchPoints) =>
    client.send("Input.dispatchTouchEvent", { type, touchPoints });
  await send("touchStart", [{ x: from.x, y: from.y }]);
  for (let i = 1; i <= 10; i += 1) {
    await send("touchMove", [
      {
        x: from.x + ((to.x - from.x) * i) / 10,
        y: from.y + ((to.y - from.y) * i) / 10,
      },
    ]);
    await page.waitForTimeout(16);
  }
  await send("touchEnd", []);
}

test.use({ viewport: { width: 400, height: 800 }, hasTouch: true });
test.afterAll(() => db.$disconnect());

test("[004-AC4] [004-AC5] [004-AC7] [004-AC12] finger order, mouse crop, double click, closing while processing", async ({
  page,
}) => {
  const me = await addAccount("finger");
  await signIn(page, me.username);
  await page.goto("/create/post");
  await expect(button(page, "Choose files")).toBeVisible();
  await page
    .locator("input[type=file]")
    .setInputFiles([await photo("a.jpg"), await photo("b.jpg")]);
  const thumbs = page.locator("[data-file]");
  await expect(thumbs).toHaveCount(2);
  await drag(page, await centre(thumbs.nth(0)), await centre(thumbs.nth(1)));
  await expect(thumbs.nth(0)).toHaveAttribute("aria-label", /b\.jpg$/);
  await expect(thumbs.nth(1)).toHaveAttribute("aria-label", /a\.jpg$/);

  await button(page, "1:1").click();
  const frame = page.getByRole("group", { name: /^Frame/ });
  const middle = await centre(frame);
  await page.mouse.move(middle.x, middle.y);
  await page.mouse.down();
  await page.mouse.move(middle.x + middle.width / 2, middle.y, { steps: 5 });
  await page.mouse.up();
  await expect
    .poll(() =>
      frame.locator("img").evaluate((img) => parseFloat(img.style.left)),
    )
    .toBeCloseTo(0, 1);
  await button(page, "Next").click();
  await button(page, "Next").click();

  await page.route("**/api/posts/*", async (route) => {
    const response = await route.fetch();
    const post = await response.json();
    await route.fulfill({
      response,
      json: post.media ? { ...post, state: "PROCESSING" } : post,
    });
  });
  await button(page, "Publish").dblclick();
  await expect(page.getByText(/^Files are being processed/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const posts = await db.post.findMany({
    where: { authorId: me.id },
    include: { media: { orderBy: { position: "asc" } } },
  });
  expect(posts).toHaveLength(1);
  expect(posts[0].media).toHaveLength(2);
  // Файли дуюм (a.jpg) интихоб буд: танҳо он ба канори чап кашида шуд.
  expect(posts[0].media.map((m) => m.cropX)).toEqual([0.5, 0]);
  // Дархости дар роҳмонда набояд ба тести навбатӣ гузарад.
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("[004-AC23] [004-AC25] swipe changes the slide, the language changes the time", async ({
  page,
}) => {
  const me = await addAccount("swipe");
  const id = await publish(page, me, [await photo("a"), await photo("b")], {});
  await db.post.update({
    where: { id },
    data: { publishedAt: new Date(Date.now() - 5.5 * 60_000) },
  });
  await page.goto(`/p/${id}`);
  const card = page.getByRole("article");
  await expect(card.getByText("1/2")).toBeVisible();
  const { x, y } = await centre(card.getByRole("img").first());
  await drag(page, { x: x + 110, y }, { x: x - 150, y });
  await expect(card.getByText("2/2")).toBeVisible();

  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(card.locator("time")).toHaveText("5m");
  await button(page, "More").click();
  await page.getByRole("menuitemradio", { name: "Русский" }).click();
  await expect(card.locator("time")).toHaveText("5 мин.");
  await page.getByRole("menuitemradio", { name: "Тоҷикӣ" }).click();
  await expect(card.locator("time")).toHaveText("5 дақиқа");
});

test("[004-AC29] [004-AC30] [004-AC31] only the nearest video plays, sound and pause are remembered", async ({
  page,
}) => {
  const author = await addAccount("films");
  const reader = await addAccount("reader");
  await addFollow(reader, author);
  const dir = await mkdtemp(path.join(os.tmpdir(), "e2e-video-"));
  const buffer = await readFile(
    await makeVideo(dir, "v.mp4", [
      ..."-f lavfi -i testsrc=s=320x320:r=10:d=4".split(" "),
      ..."-pix_fmt yuv420p -c:v libx264".split(" "),
    ]),
  );
  const film = { mimeType: "video/mp4", durationMs: 4000, buffer };
  await publish(page, author, [film], {});
  await publish(page, author, [film], {});
  await signIn(page, reader.username);
  await page.goto("/?variant=following");
  const cards = page.getByRole("article");
  await expect(cards).toHaveCount(2);
  const playing = () =>
    page
      .locator("video")
      .evaluateAll((all) => all.map((v) => (v.paused ? "-" : "play")));
  const show = (i) =>
    page
      .locator("video")
      .nth(i)
      .evaluate((v) => v.scrollIntoView({ block: "center" }));
  await show(0);
  await expect.poll(playing).toEqual(["play", "-"]);
  await button(cards.nth(0), "Turn sound on").click();
  await show(1);
  await expect.poll(playing).toEqual(["-", "play"]);
  expect(
    await page
      .locator("video")
      .nth(1)
      .evaluate((v) => v.muted),
  ).toBe(false);

  const hide = (hidden) =>
    page.evaluate((value) => {
      Object.defineProperty(document, "hidden", {
        value,
        configurable: true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);
  await hide(true);
  await expect.poll(playing).toEqual(["-", "-"]);
  await hide(false);
  await expect.poll(playing).toEqual(["-", "play"]);

  await button(cards.nth(1), "Pause").click();
  await show(0);
  await expect.poll(playing).toEqual(["play", "-"]);
  await show(1);
  await expect.poll(playing).toEqual(["-", "-"]);
});
