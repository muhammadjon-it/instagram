import { expect, test } from "@playwright/test";
import {
  act,
  bubble,
  call,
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
import { button, photo } from "./posts.js";

test.afterAll(() => db.$disconnect());

let world;
test.beforeEach(async ({ browser }) => {
  world = await pair(browser);
});
test.afterEach(() => close(world.one, world.two));

async function sendPhoto(page, id) {
  const { mimeType, buffer } = await photo(300, 300);
  const { id: mediaId } = await call(page, "post", "/uploads/init", {
    kind: "message-image",
    mimeType,
    byteSize: buffer.length,
  });
  await page.request.put(`/api/uploads/${mediaId}/content`, {
    headers: { "content-type": mimeType },
    data: buffer,
  });
  await call(page, "post", `/uploads/${mediaId}/complete`, {});
  while ((await call(page, "get", `/uploads/${mediaId}`)).state !== "PUBLISHED")
    await new Promise((resolve) => setTimeout(resolve, 100));
  return say(page, id, undefined, { mediaId });
}

test("[009-AC32] [009-AC4] info: profile, files, restrict, block", async () => {
  const { one, two, id, second } = world;
  await say(two, id, "салом");
  await sendPhoto(two, id);
  await one.goto(chatUrl(id));
  await button(one, "Chat info").click();
  const info = one.getByRole("complementary", { name: "Details" });
  await expect(info.getByRole("link", { name: /Bobur/ })).toHaveAttribute(
    "href",
    `/${second.username}`,
  );
  await expect(button(info, "Open: Photo")).toBeVisible();
  await shot(one, "009-AC32-info");
  await info.getByRole("switch", { name: "Restrict" }).click();
  await expect(info.getByRole("switch", { name: "Restrict" })).toBeChecked();
  await expect(one.getByRole("link", { name: "Requests (1)" })).toBeVisible();
  await say(two, id, "баъди Restrict");
  await expect(bubble(one, "баъди Restrict")).toBeVisible();
  await two.goto(chatUrl(id));
  await expect(log(two).locator("[data-status]")).toHaveText("Sent");
  await expect(two.getByText("Active now")).toHaveCount(0);
  await expect(field(two)).toBeVisible();
  await info.getByRole("switch", { name: "Restrict" }).click();
  await expect(list(one).getByRole("link", { name: /Bobur/ })).toBeVisible();
  await expect(log(two).locator("[data-status]")).toHaveText("Seen");

  await button(info, "Block").click();
  await button(one.getByRole("dialog"), "Block").click();
  await expect(button(info, "Unblock")).toBeVisible();
  await expect(field(one)).toHaveCount(0);
  await expect(bubble(one, "салом")).toBeVisible();
});

test("[009-AC33] report a message with a reason, the copy stays after unsend", async () => {
  const { one, two, id } = world;
  const message = await say(two, id, "таҳдид");
  await one.goto(chatUrl(id));
  await act(one, "таҳдид", "Message actions");
  await one.getByRole("menuitem", { name: "Report" }).click();
  await shot(one, "009-AC33-report");
  await one
    .getByRole("dialog")
    .getByRole("button")
    .filter({ hasText: /Spam/i })
    .click();
  await expect(one.getByRole("dialog")).toHaveCount(0);
  await call(two, "delete", `/messages/${message.id}`);
  await expect(bubble(one, "таҳдид")).toHaveCount(0);
  const report = await db.report.findFirst({ where: { targetId: message.id } });
  expect(report.snapshot).toMatchObject({ body: "таҳдид" });
});

test("[009-AC34] a notification opens the chat and is read by it", async () => {
  const { one, two, id } = world;
  await one.goto("/?variant=following");
  const menu = one.getByRole("navigation", { name: "Menu" }).first();
  await say(two, id, "як");
  await say(two, id, "ду");
  const bell = menu.getByRole("button", { name: /Notifications/ });
  await expect(bell).toContainText("1");
  await bell.click();
  const row = one.getByRole("link", { name: /sent you a message/ });
  await expect(row).toHaveCount(1);
  await row.click();
  await expect(one).toHaveURL(chatUrl(id));
  await expect(bubble(one, "ду")).toBeVisible();
  await expect(bell).not.toContainText("1");
  // Чати дар экран буда огоҳинома намедиҳад.
  await say(two, id, "се");
  await expect(bubble(one, "се")).toBeVisible();
  await expect(bell).not.toContainText("1");
});

test("[009-AC31] [005-AC33] Active Status in Settings hides both sides", async () => {
  const { one, two, id } = world;
  await two.goto(chatUrl(id));
  await one.goto(chatUrl(id));
  await expect(two.getByText("Active now")).toBeVisible();
  await one.goto("/settings/privacy");
  const toggle = one.getByRole("switch", { name: "Show activity status" });
  await expect(toggle).toBeChecked();
  await shot(one, "009-AC31-settings");
  await toggle.click();
  await expect(two.getByText("Active now")).toHaveCount(0);
  await one.goto(chatUrl(id));
  await expect(field(one)).toBeVisible();
  await expect(one.getByText("Active now")).toHaveCount(0);
});
