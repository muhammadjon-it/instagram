import { expect, test } from "@playwright/test";
import {
  bubble,
  chatUrl,
  close,
  db,
  field,
  list,
  log,
  pair,
  say,
  shot,
} from "./chats.js";
import { button, photo, video } from "./posts.js";

// Микрофони сохтаи Chrome: садои «бип» бе дастгоҳи воқеӣ.
test.use({
  launchOptions: {
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
      "--autoplay-policy=no-user-gesture-required",
    ],
  },
});
test.afterAll(() => db.$disconnect());

let world;
test.beforeEach(async ({ browser }) => {
  world = await pair(browser);
});
test.afterEach(() => close(world.one, world.two));

const attach = (page, file) =>
  page.locator("form input[type=file]").setInputFiles(file);

test("[009-AC18] [009-AC19] photo: preview and caption, progress, retry, then both see it", async () => {
  const { one, two, id } = world;
  await one.goto(chatUrl(id));
  await two.goto(chatUrl(id));
  await expect(field(one)).toBeVisible();
  await attach(one, {
    name: "note.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("x"),
  });
  await expect(one.getByText(/note\.pdf/)).toBeVisible();
  await attach(one, {
    name: "big.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.alloc(20_000_001),
  });
  await expect(one.getByText(/big\.jpg.*20 MB/)).toBeVisible();

  await attach(one, { name: "a.jpg", ...(await photo(800, 600)) });
  await expect(one.getByRole("img", { name: "Photo" })).toBeVisible();
  await field(one).fill("аз сафар");
  await shot(one, "009-AC18-preview");
  await one.route("**/api/uploads/*/content", (route) => route.abort());
  await button(one, "Send").click();
  await expect(one.getByText("Not sent")).toBeVisible();
  await expect(log(two).locator("[data-message]")).toHaveCount(0);
  await one.unroute("**/api/uploads/*/content");
  await button(one, "Retry").click();
  for (const page of [one, two]) {
    await expect(bubble(page, "аз сафар")).toBeVisible();
    await expect(button(page, "Open: Photo")).toHaveCount(1);
  }
  await expect(list(two)).toContainText("Photo");
  await button(two, "Open: Photo").click();
  await expect(two.getByRole("dialog", { name: "Photo" })).toBeVisible();
  await two.keyboard.press("Escape");
  await shot(two, "009-AC18-photo");
});

test("[009-AC18] a video goes through processing and opens with controls", async () => {
  const { one, two, id } = world;
  await one.goto(chatUrl(id));
  await two.goto(chatUrl(id));
  await expect(field(one)).toBeVisible();
  await attach(one, { name: "v.mp4", ...(await video()) });
  await button(one, "Send").click();
  await button(two, "Open: Video").click();
  await expect(
    two.getByRole("dialog", { name: "Video" }).locator("video"),
  ).toBeVisible();
});

test("[009-AC20] voice: record, listen, cancel, send and play on the other side", async () => {
  const { one, two, id } = world;
  await one.goto(chatUrl(id));
  await two.goto(chatUrl(id));
  await button(one, "Voice message").click();
  await expect(one.getByText("Recording")).toBeVisible();
  await expect(one.getByText("0:02 / 1:00")).toBeVisible();
  await shot(one, "009-AC20-recording");
  await button(one, "Cancel").click();
  await expect(field(one)).toBeVisible();
  await button(one, "Voice message").click();
  await expect(one.getByText("0:02 / 1:00")).toBeVisible();
  await button(one, "Stop").click();
  await button(one, "Play").click();
  await expect(button(one, "Pause")).toBeVisible();
  await button(one, "Send").click();
  const play = log(two).getByRole("button", { name: "Play" });
  await expect(play).toBeVisible();
  await expect(list(two)).toContainText("Voice message");
  await shot(two, "009-AC20-voice");
  await play.click();
  await expect(button(two, "Pause")).toBeVisible();
  await expect(log(two).getByRole("button", { name: "Play" })).toBeVisible();
  expect(await db.message.count({ where: { conversationId: id } })).toBe(1);
});

test("[009-AC20] recording stops by itself at 60 seconds", async () => {
  test.setTimeout(90_000);
  const { one, id } = world;
  await one.goto(chatUrl(id));
  await button(one, "Voice message").click();
  await expect(button(one, "Play")).toBeVisible({ timeout: 65_000 });
  await button(one, "Send").click();
  await expect(log(one).locator("[data-message]")).toHaveCount(1, {
    timeout: 15_000,
  });
  const { media } = await db.message.findFirst({
    where: { conversationId: id },
    include: { media: true },
  });
  expect(media.durationMs).toBeGreaterThan(59_000);
  expect(media.durationMs).toBeLessThanOrEqual(60_000);
});

test("[009-AC21] no microphone or no permission: the reason and the way out", async () => {
  const { one, id } = world;
  await say(one, id, "а");
  for (const [name, text] of [
    ["NotAllowedError", /not allowed.*lock icon/],
    ["NotFoundError", /No microphone found/],
  ]) {
    await one.goto(chatUrl(id));
    await expect(field(one)).toBeVisible();
    await one.evaluate((error) => {
      navigator.mediaDevices.getUserMedia = () =>
        Promise.reject(new DOMException("no", error));
    }, name);
    await button(one, "Voice message").click();
    await expect(one.getByText(text)).toBeVisible();
    if (name === "NotAllowedError") await shot(one, "009-AC21-denied");
    await button(one, "Close").click();
    await expect(field(one)).toBeVisible();
  }
});
