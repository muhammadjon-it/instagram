// Instants (R-136): камера, як бор дидан, Undo, ҷавоб, бойгонӣ.
import { expect, test } from "@playwright/test";
import { close, db, pair } from "./chats.js";
import { button } from "./posts.js";
import { toast } from "./stories.js";

// Камераи сохтаи Chrome.
test.use({
  launchOptions: {
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  },
});
test.afterAll(() => db.$disconnect());

let world;
test.beforeEach(async ({ browser }) => {
  world = await pair(browser);
});
test.afterEach(() => close(world.one, world.two));

const dialog = (page) => page.getByRole("dialog");
async function send(page, caption) {
  await page.goto("/direct");
  await button(page, "New Instant").click();
  await button(dialog(page), "Take photo").click();
  if (caption)
    await dialog(page).getByLabel("Caption (optional)").fill(caption);
  await button(dialog(page), "Send").click();
  await expect(dialog(page).getByText("Sent to 1")).toBeVisible({
    timeout: 15_000,
  });
}

test("[013-AC15] [013-AC17] [013-AC20] from the camera to one look and an answer", async () => {
  const { one, two, first } = world;
  await two.goto("/direct");
  await send(one, "Аз камера");
  await expect(one.locator("input[type=file]")).toHaveCount(0);
  await button(dialog(one), "Close").last().click();
  // Рӯйхати дӯст бе аз нав бор кардан нав мешавад.
  await button(two, `Instants from @${first.username}: 1`).click();
  await expect(dialog(two)).toContainText("only once");
  await button(dialog(two), "View").click();
  await expect(dialog(two).getByRole("img")).toBeVisible();
  await expect(dialog(two)).toContainText("Аз камера");
  await button(dialog(two), "Reply with 🔥").click();
  await expect(toast(two, "Reply sent")).toBeVisible();
  await two.keyboard.press("Escape");
  await expect(two.getByRole("button", { name: /^Instants from/ })).toHaveCount(
    0,
  );
  await expect(
    one.getByRole("region", { name: "Messages" }).first(),
  ).toContainText("🔥");
});

test("[013-AC16] no camera or no permission: the reason and how to allow", async () => {
  const { one } = world;
  for (const [name, text] of [
    ["NotAllowedError", "The camera is not allowed"],
    ["NotFoundError", "No camera found"],
  ]) {
    await one.addInitScript((error) => {
      navigator.mediaDevices.getUserMedia = () =>
        Promise.reject(new DOMException("x", error));
    }, name);
    await one.goto("/direct");
    await button(one, "New Instant").click();
    await expect(dialog(one).getByRole("alert")).toContainText(text);
    await expect(button(dialog(one), "Try again")).toBeVisible();
  }
});

test("[013-AC18] undo right after sending", async () => {
  const { one, two } = world;
  await two.goto("/direct");
  await send(one);
  const waiting = two.getByRole("button", { name: /^Instants from/ });
  await expect(waiting).toBeVisible();
  await button(dialog(one), "Undo").click();
  await expect(toast(one, "Taken back from 1")).toBeVisible();
  await expect(waiting).toHaveCount(0);
});

test("[013-AC21] [013-AC22] the archive: open, put into a Story, delete", async () => {
  const { one } = world;
  await send(one, "Нусхаи ман");
  await one.setViewportSize({ width: 360, height: 740 });
  await one.goto("/archive/instants");
  const item = one.getByRole("button", { name: /^Instant, / });
  await item.click();
  await expect(dialog(one)).toContainText("Opened by 0 of 1");
  await button(dialog(one), "Add to story").click();
  await expect(one.getByRole("dialog").last()).toBeVisible();
  await one.goto("/archive/instants");
  expect(
    await one.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await item.click();
  await button(dialog(one), "Delete").click();
  await button(dialog(one).last(), "Delete").click();
  await expect(toast(one, "Instant deleted")).toBeVisible();
  await expect(one.getByText("No Instants yet")).toBeVisible();
});
