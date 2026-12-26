// Гурӯҳчат (R-111, R-114) бо се браузер.
import { expect, test } from "@playwright/test";
import {
  act,
  bubble,
  call,
  chatUrl,
  close,
  db,
  field,
  log,
  pair,
  say,
} from "./chats.js";
import { signIn } from "./helpers.js";
import { addAccount, addFollow } from "./people.js";
import { button } from "./posts.js";

test.afterAll(() => db.$disconnect());

let world;
test.beforeEach(async ({ browser }) => {
  world = await pair(browser);
  const third = await addAccount("chorshanbe", {
    profile: { displayName: "Chorshanbe" },
  });
  await addFollow(third, world.first);
  await addFollow(world.first, third);
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });
  const three = await context.newPage();
  await signIn(three, third.username);
  Object.assign(world, { third, three });
});
test.afterEach(() => close(world.one, world.two, world.three));

const make = ({ one, second, third }, title) =>
  call(one, "post", "/groups", {
    accountIds: [second.id, third.id],
    ...(title && { title }),
  });

test("[014-AC1] [014-AC8] create from New message, everybody writes, the names are shown", async () => {
  const { one, two, three, second, third } = world;
  await one.goto("/direct");
  await button(one, "New message").first().click();
  await button(one.getByRole("dialog"), "Create group").click();
  const dialog = one.getByRole("dialog");
  await expect(button(dialog, "Create group")).toBeDisabled();
  await dialog.getByLabel("Group name").fill("Синфи мо");
  await dialog.getByRole("checkbox", { name: second.username }).click();
  await expect(button(dialog, "Create group")).toBeDisabled();
  await dialog.getByRole("checkbox", { name: third.username }).click();
  await button(dialog, "Create group").click();
  await expect(one).toHaveURL(/\/direct\/t\//);
  await expect(log(one)).toContainText("created the group");
  const path = new URL(one.url()).pathname;
  await two.goto(path);
  await three.goto(path);
  await field(one).fill("Салом ба ҳама");
  await one.keyboard.press("Enter");
  for (const page of [two, three]) {
    await expect(bubble(page, "Салом ба ҳама")).toBeVisible();
    await expect(log(page)).toContainText("Amina");
  }
  await field(two).fill("Ман Бобур");
  await two.keyboard.press("Enter");
  await expect(bubble(three, "Ман Бобур")).toBeVisible();
  await expect(log(three)).toContainText("Bobur");
  // Занг дар гурӯҳ нест (014-AC12).
  await expect(button(one, "Audio call")).toHaveCount(0);
});

test("[014-AC9] who has seen the message", async () => {
  const { one, two } = world;
  const { id } = await make(world);
  await one.goto(chatUrl(id));
  await say(one, id, "кӣ дид?");
  await two.goto(chatUrl(id));
  await expect(bubble(two, "кӣ дид?")).toBeVisible();
  await expect(one.getByText("Seen by Bobur")).toBeVisible();
  await act(one, "кӣ дид?", "Message actions");
  await one.getByRole("menuitem", { name: "Seen by" }).click();
  const dialog = one.getByRole("dialog");
  await expect(dialog.getByRole("list", { name: "Seen by" })).toContainText(
    "Bobur",
  );
  await expect(
    dialog.getByRole("list", { name: "Not seen yet" }),
  ).toContainText("Chorshanbe");
});

test("[014-AC2] [014-AC3] [014-AC5] [014-AC11] rename, remove, the removed one can not write", async () => {
  const { one, two, three } = world;
  const { id } = await make(world, "Кӯҳна");
  await say(one, id, "пеш аз хориҷ");
  await two.goto(chatUrl(id));
  await three.goto(chatUrl(id));
  await expect(field(three)).toBeVisible();
  await button(two, "Chat info").click();
  await expect(two.getByRole("button", { name: /^Remove / })).toHaveCount(0);
  await two.getByLabel("Group name").fill("Номи нав");
  await button(two, "Save").click();
  await expect(log(three)).toContainText("Номи нав");
  await one.goto(chatUrl(id));
  await button(one, "Chat info").click();
  await button(one, "Remove Chorshanbe").click();
  await button(one.getByRole("dialog"), "Remove").click();
  await expect(
    three.getByText("You are no longer in this group"),
  ).toBeVisible();
  await expect(field(three)).toHaveCount(0);
  await expect(bubble(three, "пеш аз хориҷ")).toBeVisible();
  await expect(log(two)).toContainText("removed Chorshanbe");
});

test("[014-AC4] the admin leaves, the oldest member becomes the admin", async () => {
  const { one, two } = world;
  const { id } = await make(world, "Синф");
  await one.goto(chatUrl(id));
  await two.goto(chatUrl(id));
  await button(two, "Chat info").click();
  await button(one, "Chat info").click();
  await button(one, "Leave group").click();
  const dialog = one.getByRole("dialog");
  await expect(dialog).toContainText("becomes the admin");
  await button(dialog, "Leave group").click();
  await expect(one.getByText("You are no longer in this group")).toBeVisible();
  await expect(button(two, "Add people")).toBeVisible();
});

test("[014-AC6] a request to a group: Accept, then write", async () => {
  const { one, second } = world;
  const wary = await addAccount("wary");
  const { id } = await call(one, "post", "/groups", {
    accountIds: [second.id, wary.id],
    title: "Бегонаҳо",
  });
  const { three } = world;
  await signIn(three, wary.username);
  await three.goto("/direct/requests");
  await three.locator(`a[href="${chatUrl(id)}"]`).click();
  await expect(three.getByText(/You were added to the group/)).toBeVisible();
  await expect(field(three)).toHaveCount(0);
  await button(three, "Accept").click();
  await expect(field(three)).toBeVisible();
});

test("[014-AC20] the group screens fit 360 and 1440 px in three languages", async () => {
  test.setTimeout(90_000);
  const { one, first } = world;
  const { id } = await make(world, "Номи хеле дарози гурӯҳ ".repeat(4).trim());
  await say(one, id, "Калимаидарозибефосила".repeat(6));
  for (const width of [360, 1440])
    for (const [language, theme, info] of [
      ["tg", "LIGHT", "Маълумоти чат"],
      ["ru", "DARK", "Информация о чате"],
      ["en", "DARK", "Chat info"],
    ]) {
      await one.setViewportSize({ width, height: 800 });
      await db.profile.update({
        where: { accountId: first.id },
        data: { language, theme },
      });
      await one.goto(chatUrl(id));
      await expect(log(one)).toBeVisible();
      const fits = () =>
        one.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        );
      expect(await fits(), `${width} ${language}`).toBe(true);
      await button(one, info).click();
      expect(await fits(), `${width} ${language} info`).toBe(true);
      if (process.env.EVIDENCE)
        await one.screenshot({
          path: `changes/014-groups-calls/evidence/014-AC20-info-${width}-${language}.png`,
        });
    }
});
