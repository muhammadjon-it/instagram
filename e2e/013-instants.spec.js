// Instants (R-136): камера, як бор дидан, ҷавоб, бойгонӣ. Дар Direct танҳо намуди телефон.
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
  for (const page of [world.one, world.two])
    await page.setViewportSize({ width: 390, height: 800 });
});
test.afterEach(() => close(world.one, world.two));

const dialog = (page) => page.getByRole("dialog");
const photo = (page) => dialog(page).locator("img[draggable=false]");
async function send(page, caption) {
  await page.goto("/direct");
  await button(page, "New Instant").click();
  await button(dialog(page), "Take photo").click();
  if (caption)
    await dialog(page).getByLabel("Caption (optional)").fill(caption);
  // «Friends» пешакӣ интихоб шудааст.
  await button(dialog(page), "Send (1)").click();
  await expect(dialog(page).getByText("Sent to 1")).toBeVisible({
    timeout: 15_000,
  });
}
// Ангуштро нигоҳ медорад. Раҳо кардан: page.mouse.up().
async function hold(page) {
  const box = await button(
    dialog(page),
    "Press and hold to view",
  ).boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
}

test("[013-AC15] [013-AC17] [013-AC20] from the camera to one look and an answer", async () => {
  const { one, two, first } = world;
  await two.goto("/direct");
  await send(one, "Аз камера");
  await expect(one.locator("input[type=file]")).toHaveCount(0);
  await button(dialog(one), "Close").last().click();
  // Рӯйхати дӯст бе аз нав бор кардан нав мешавад.
  const waiting = button(two, `Instants from @${first.username}: 1`);
  await waiting.click();
  // Пахши кӯтоҳ тамошоро намесӯзонад.
  await button(dialog(two), "Press and hold to view").click();
  await expect(photo(two)).toHaveCount(0);
  await hold(two);
  await expect(photo(two)).toBeVisible();
  await expect(dialog(two)).toContainText("Аз камера");
  await two.mouse.up();
  await expect(photo(two)).toHaveCount(0);
  await expect(dialog(two)).toContainText("The photo is gone");
  await button(dialog(two), "Reply with ❤️").click();
  await expect(toast(two, "Reply sent")).toBeVisible();
  await two.keyboard.press("Escape");
  await expect(waiting).toHaveCount(0);
  await expect(
    one.getByRole("region", { name: "Messages" }).first(),
  ).toContainText("❤️");
});

test("[013-AC15] Friends are chosen already, other people through the select", async () => {
  const { one, second } = world;
  await one.goto("/direct");
  await button(one, "New Instant").click();
  const select = (mode) => button(one, `Who can see it: ${mode}`);
  await select("Friends").click();
  await one.getByRole("radio", { name: /Choose people/ }).click();
  await one.getByRole("tab", { name: "Mutual followers" }).click();
  await one.getByLabel(second.username).check();
  await one.keyboard.press("Escape");
  await button(dialog(one), "Take photo").click();
  await expect(button(dialog(one), "Send (1)")).toBeEnabled();
  await button(dialog(one), "Who can see it: Choose people").click();
  await one.getByRole("radio", { name: /Close Friends/ }).click();
  await expect(button(dialog(one), "Send")).toBeDisabled();
  await expect(dialog(one)).toContainText("Your Close Friends list is empty");
});

test("[013-AC17] ten seconds, then the photo closes by itself", async () => {
  const { one, two, first } = world;
  await send(one);
  await two.goto("/direct");
  await button(two, `Instants from @${first.username}: 1`).click();
  await hold(two);
  await expect(photo(two)).toBeVisible();
  await expect(photo(two)).toHaveCount(0, { timeout: 12_000 });
  await two.mouse.up();
});

test("[013-AC17] leaving the window blurs the photo and tells the sender", async () => {
  const { one, two, first, second } = world;
  await send(one);
  await two.goto("/direct");
  await button(two, `Instants from @${first.username}: 1`).click();
  await hold(two);
  await expect(photo(two)).toBeVisible();
  await two.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(photo(two)).toHaveCSS("filter", /blur/);
  await two.mouse.up();
  await one.goto("/notifications");
  await expect(
    one.getByText(/may have taken a screenshot of your Instant/),
  ).toBeVisible();
  await one.goto("/archive/instants");
  await one.getByRole("button", { name: /^Instant, / }).click();
  await button(dialog(one), "Opened by 1 of 1").click();
  const list = one.getByRole("dialog", { name: "Who can see it" });
  await expect(list).toContainText(second.username);
  await expect(list).toContainText("Opened");
  await expect(list).toContainText("possible screenshot");
});

test("[013-AC15] a swipe hides the panel, the corner button brings it back", async () => {
  const { one, two, first } = world;
  await send(one);
  await two.goto("/direct");
  const waiting = button(two, `Instants from @${first.username}: 1`);
  const box = await waiting.boundingBox();
  await two.mouse.move(box.x + 30, box.y + 30);
  await two.mouse.down();
  await two.mouse.move(box.x + 180, box.y + 32, { steps: 6 });
  await two.mouse.up();
  await expect(waiting).toHaveCount(0);
  await two.reload();
  await button(two, "Show Instants").click();
  await expect(waiting).toBeVisible();
  // Дар компютер Instants дар чатҳо нест.
  await two.setViewportSize({ width: 1280, height: 800 });
  await expect(waiting).toBeHidden();
  await expect(button(two, "New Instant")).toBeHidden();
});

test("[013-AC16] no camera or no permission: the reason and a test photo", async () => {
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
  await button(dialog(one), "Make a test photo").click();
  await expect(dialog(one).getByAltText("Your photo")).toBeVisible();
});

test("[013-AC18] after sending the camera is ready again, delete takes the photo back", async () => {
  const { one, two } = world;
  await two.goto("/direct");
  await send(one);
  const waiting = two.getByRole("button", { name: /^Instants from/ });
  await expect(waiting).toBeVisible();
  // Экрани алоҳида нест: камера боз тайёр аст. Undo дар меню нест, ҳазф онро аз ҳама мегирад.
  await expect(button(dialog(one), "Take photo")).toBeEnabled();
  await button(dialog(one), "Your Instants").click();
  await one
    .getByRole("button", { name: /^Instant, / })
    .first()
    .click();
  await button(one, "Menu").click();
  await expect(one.getByRole("menuitem", { name: "Undo" })).toHaveCount(0);
  await one.getByRole("menuitem", { name: "Delete" }).click();
  await button(one.getByRole("alertdialog"), "Delete").click();
  await expect(toast(one, "Instant deleted")).toBeVisible();
  await expect(waiting).toHaveCount(0);
});

test("[013-AC21] a recap of two photos stays in the archive", async () => {
  const { one } = world;
  await send(one);
  await send(one);
  await one.goto("/archive/instants");
  const items = one.getByRole("button", { name: /^Instant, / });
  await button(one, "Create a recap").click();
  await items.nth(0).click();
  await items.nth(1).click();
  await button(one, "Create (2)").click();
  await expect(toast(one, "Recap saved")).toBeVisible({ timeout: 15_000 });
  await expect(items).toHaveCount(3);
});

test("[013-AC21] [013-AC22] own photos: reactions, a Story, delete from the menu", async () => {
  const { one, two, first, second } = world;
  await send(one, "Нусхаи ман");
  await two.goto("/direct");
  await button(two, `Instants from @${first.username}: 1`).click();
  await expect(button(dialog(two), "Reply with ❤️")).toBeDisabled();
  await hold(two);
  await expect(photo(two)).toBeVisible();
  await two.mouse.up();
  await button(dialog(two), "Reply with ❤️").click();
  await expect(toast(two, "Reply sent")).toBeVisible();

  await one.setViewportSize({ width: 360, height: 640 });
  await one.goto("/direct");
  await button(one, "New Instant").click();
  await button(dialog(one), "Your Instants").click();
  const item = one.getByRole("button", { name: /^Instant, / });
  await expect(one.getByRole("region", { name: "This week" })).toContainText(
    "❤️ 1",
  );
  await item.click();
  const reactions = one.getByRole("region", { name: "Reactions" });
  await expect(reactions).toContainText(second.username);
  await expect(reactions).toContainText("❤️");
  const menu = button(one, "Menu");
  await menu.click();
  await one.getByRole("menuitem", { name: "Add to story" }).click();
  await expect(one.getByRole("dialog").last()).toBeVisible();

  await one.goto("/archive/instants");
  expect(
    await one.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await item.click();
  await menu.click();
  await one.getByRole("menuitem", { name: "Delete" }).click();
  await button(one.getByRole("alertdialog"), "Delete").click();
  await expect(toast(one, "Instant deleted")).toBeVisible();
  await expect(one.getByText("No Instants yet")).toBeVisible();
});
