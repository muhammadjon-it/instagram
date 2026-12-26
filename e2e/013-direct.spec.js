// Тартиби чатҳо, паёми ба вақт мондашуда ва тарҷума (013).
import { expect, test } from "@playwright/test";
import {
  act,
  bubble,
  chatUrl,
  chatWith,
  close,
  db,
  field,
  list,
  pair,
  say,
} from "./chats.js";
import { signIn } from "./helpers.js";
import { addAccount, addFollow } from "./people.js";
import { button } from "./posts.js";
import { toast } from "./stories.js";

test.afterAll(() => db.$disconnect());

let world;
test.beforeEach(async ({ browser }) => {
  world = await pair(browser);
  await say(world.two, world.id, "салом");
});
test.afterEach(() => close(world.one, world.two));

const rows = (page) => list(page).locator('a[href^="/direct/t/"]');
async function choose(page, name, item) {
  await rows(page).filter({ hasText: name }).hover();
  await button(page, `Chat actions: ${name}`).click();
  await page.getByRole("menuitem", { name: item, exact: true }).click();
}

test("[013-AC1] pin keeps the chat on top, the fourth is refused with a reason", async () => {
  const { one, first } = world;
  for (const name of ["Dilshod", "Eraj", "Farida"]) {
    const other = await addAccount(name.toLowerCase(), {
      profile: { displayName: name },
    });
    await addFollow(first, other);
    await say(one, await chatWith(one, other), "x");
  }
  await one.goto("/direct");
  await choose(one, "Bobur", "Pin");
  await expect(rows(one).first()).toContainText("Bobur");
  await expect(rows(one).first().getByLabel("Pinned")).toBeVisible();
  await choose(one, "Dilshod", "Pin");
  await choose(one, "Eraj", "Pin");
  await expect(list(one).getByLabel("Pinned")).toHaveCount(3);
  await choose(one, "Farida", "Pin");
  await expect(toast(one, /3/)).toBeVisible();
  await choose(one, "Bobur", "Unpin");
  await expect(list(one).getByLabel("Pinned")).toHaveCount(2);
});

test("[013-AC2] mute asks how long and shows it, unmute", async () => {
  const { one, two, id } = world;
  await one.goto("/direct");
  await choose(one, "Bobur", "Mute");
  await button(one.getByRole("dialog"), "8 hours").click();
  await expect(rows(one).getByLabel("Muted")).toBeVisible();
  await say(two, id, "нав");
  await expect(rows(one)).toContainText("нав");
  await choose(one, "Bobur", "Unmute");
  await expect(rows(one).getByLabel("Muted")).toHaveCount(0);
});

test("[013-AC3] archive moves the chat to its own page and back", async () => {
  const { one, two, id } = world;
  await one.goto("/direct");
  await choose(one, "Bobur", "Archive");
  await expect(rows(one)).toHaveCount(0);
  await list(one).getByRole("link", { name: "Archive (1)" }).click();
  await expect(one).toHaveURL("/direct/archived");
  await say(two, id, "аз бойгонӣ намебарояд");
  await expect(rows(one)).toContainText("аз бойгонӣ намебарояд");
  await choose(one, "Bobur", "Unarchive");
  await expect(rows(one)).toHaveCount(0);
  await one.goto("/direct");
  await expect(rows(one)).toHaveCount(1);
});

test("[013-AC4] [013-AC5] the theme is for this chat and for me only", async () => {
  const { one, two, id } = world;
  await one.goto(chatUrl(id));
  await button(one, "Chat info").click();
  await one.getByText("Dark", { exact: true }).click();
  const themed = (page) =>
    page.locator('[data-theme="dark"]').filter({ has: field(page) });
  await expect(themed(one).last()).toBeVisible();
  await one.reload();
  await expect(themed(one).last()).toBeVisible();
  await expect(one.locator("html")).not.toHaveAttribute("data-theme", "dark");
  await two.goto(chatUrl(id));
  await expect(field(two)).toBeVisible();
  await expect(themed(two)).toHaveCount(0);
});

test("[013-AC6] [013-AC7] schedule, edit, send now", async () => {
  const { one, two, id } = world;
  await two.goto(chatUrl(id));
  await one.goto(chatUrl(id));
  await field(one).fill("пагоҳ мефиристам");
  await button(one, "Schedule").click();
  const dialog = one.getByRole("dialog");
  await dialog.getByLabel("Date and time").fill("2020-01-01T10:00");
  await dialog.locator("form").evaluate((form) => (form.noValidate = true));
  await button(dialog, "Schedule").click();
  await expect(dialog.getByRole("alert")).toContainText("at least 1 minute");
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  await dialog.getByLabel("Date and time").fill(`${tomorrow}T10:00`);
  await button(dialog, "Schedule").click();
  await expect(toast(one, "Message scheduled")).toBeVisible();
  await expect(field(one)).toHaveValue("");
  await expect(bubble(two, "пагоҳ мефиристам")).toHaveCount(0);
  await button(one, "Scheduled messages: 1").click();
  await button(one.getByRole("dialog"), "Edit").click();
  const edit = one.getByRole("dialog", { name: "Edit scheduled message" });
  await edit.getByLabel("Message text").fill("ҳозир мефиристам");
  await button(edit, "Save").click();
  await button(one.getByRole("dialog"), "Send now").click();
  await expect(bubble(two, "ҳозир мефиристам")).toBeVisible();
  await expect(one.getByText("No scheduled messages")).toBeVisible();
});

test("[013-AC9] the time is shown in the zone from Settings", async () => {
  const { one, id, first } = world;
  await db.profile.update({
    where: { accountId: first.id },
    data: { timeZone: "Asia/Tokyo" },
  });
  const sendAt = new Date(Date.now() + 2 * 86_400_000);
  sendAt.setUTCHours(1, 30, 0, 0); // дар Токио 10:30
  await db.scheduledMessage.create({
    data: { conversationId: id, senderId: first.id, body: "Токио", sendAt },
  });
  await one.goto(chatUrl(id));
  await button(one, "Scheduled messages: 1").click();
  await expect(one.getByRole("dialog").locator("time")).toContainText("10:30");
  await button(one.getByRole("dialog"), "Edit").click();
  await expect(one.getByLabel("Date and time")).toHaveValue(/T10:30$/);
});

test("[013-AC10] a failed message says so without a reason", async () => {
  const { one, id, first } = world;
  await db.scheduledMessage.create({
    data: {
      conversationId: id,
      senderId: first.id,
      body: "нарафт",
      sendAt: new Date(Date.now() - 60_000),
      state: "FAILED",
    },
  });
  await one.goto(chatUrl(id));
  await button(one, "Scheduled messages: 1").click();
  await expect(one.getByRole("dialog").getByRole("alert")).toHaveText(
    "Not sent. Choose a new time or delete it.",
  );
  await button(one.getByRole("dialog"), "Delete").click();
  await expect(one.getByText("No scheduled messages")).toBeVisible();
});

test("[013-AC11] [013-AC12] translation asks once, shows the text, and keeps the original on an error", async () => {
  const { one, id } = world;
  let calls = 0;
  let broken = false;
  // Хидмати воқеӣ даъват намешавад.
  await one.route("**/api/messages/*/translation", (route) => {
    calls += 1;
    return broken
      ? route.fulfill({
          status: 503,
          json: { code: "TRANSLATION_UNAVAILABLE" },
        })
      : route.fulfill({ json: { text: "hello" } });
  });
  await one.goto(chatUrl(id));
  await act(one, "салом", "Message actions");
  await one.getByRole("menuitem", { name: "Translate" }).click();
  const ask = one.getByRole("dialog");
  await expect(ask).toContainText("MyMemory");
  expect(calls).toBe(0);
  await button(ask, "I agree").click();
  await expect(one.locator("[data-translation]")).toHaveText("hello");
  await button(one, "Original text").click();
  await expect(one.locator("[data-translation]")).toHaveCount(0);
  await one.reload();
  broken = true;
  await act(one, "салом", "Message actions");
  await one.getByRole("menuitem", { name: "Translate" }).click();
  await expect(one.getByText("Translation is not available now")).toBeVisible();
  await expect(bubble(one, "салом")).toBeVisible();
});

test("[013-AC22] the new Direct screens fit 360 and 1440 px in three languages", async () => {
  test.setTimeout(90_000);
  const { one, id, first } = world;
  await db.scheduledMessage.create({
    data: {
      conversationId: id,
      senderId: first.id,
      body: "Калимаидарозибефосила".repeat(6),
      sendAt: new Date(Date.now() + 86_400_000),
    },
  });
  await signIn(one, first.username);
  for (const width of [360, 1440])
    for (const [language, theme] of [
      ["tg", "LIGHT"],
      ["ru", "DARK"],
      ["en", "DARK"],
    ]) {
      await one.setViewportSize({ width, height: 800 });
      await db.profile.update({
        where: { accountId: first.id },
        data: { language, theme },
      });
      for (const path of ["/direct", "/direct/archived", chatUrl(id)]) {
        await one.goto(path);
        await expect(one.locator("[data-skeleton]")).toHaveCount(0);
        expect(
          await one.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth,
          ),
          `${path} ${width} ${language}`,
        ).toBe(true);
        if (process.env.EVIDENCE)
          await one.screenshot({
            path: `changes/013-direct-extras/evidence/013-AC22-${path.split("/")[2] ?? "list"}-${width}-${language}.png`,
          });
      }
    }
});
