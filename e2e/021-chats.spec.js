// Иловаҳои чат (021) дар ду браузер. Сурат: EVIDENCE=<папка>.
import { expect, test } from "@playwright/test";
import { bubble, chatUrl, close, db, field, log, pair, say } from "./chats.js";
import { button } from "./posts.js";

const { EVIDENCE } = process.env;
const shot = (page, info, name) =>
  page.screenshot({
    path: EVIDENCE ? `${EVIDENCE}/${name}.png` : info.outputPath(`${name}.png`),
  });
test.afterAll(() => db.$disconnect());

let world;
test.beforeEach(async ({ browser }) => {
  world = await pair(browser);
  await say(world.two, world.id, "салом");
  for (const page of [world.one, world.two]) await page.goto(chatUrl(world.id));
});
test.afterEach(() => close(world.one, world.two));

test("[021-AC6] a vote appears for the other person without a refresh", async ({}, info) => {
  const { one, two } = world;
  await button(one, "Poll or event").click();
  await one.getByRole("menuitem", { name: "New poll" }).click();
  const dialog = one.getByRole("dialog", { name: "New poll" });
  await dialog.getByLabel("Question").fill("Where?");
  await dialog.getByLabel("Answer 1").fill("Park");
  await dialog.getByLabel("Answer 2").fill("Home");
  await button(dialog, "Send").click();
  const option = (page) =>
    log(page).getByRole("button", { name: "Park", exact: false });
  await option(two).click();
  await expect(option(one)).toContainText("1 vote");
  await shot(one, info, "021-AC6-poll-1280");
});

test("[021-AC11] an answer to an event is shown to both", async ({}, info) => {
  const { one, two } = world;
  await button(one, "Poll or event").click();
  await one.getByRole("menuitem", { name: "New event" }).click();
  const dialog = one.getByRole("dialog", { name: "New event" });
  await dialog.getByLabel("Title").fill("Dinner");
  await dialog.getByLabel("Date and time").fill("2027-06-01T19:00");
  await button(dialog, "Send").click();
  await log(two).getByRole("button", { name: "Going" }).click();
  await expect(log(one).getByText("Going: Bobur")).toBeVisible();
  await shot(one, info, "021-AC11-event-1280");
});

test("[021-AC5] the disappearing mode says that screenshots cannot be blocked", async ({}, info) => {
  const { one, two } = world;
  await button(one, "Chat info").click();
  await one.getByRole("switch", { name: "Disappearing messages" }).click();
  await expect(
    two.getByRole("status").filter({ hasText: "cannot block screenshots" }),
  ).toBeVisible();
  await shot(two, info, "021-AC5-mode-1280");
});

test("[021-AC10] a quick reply is only put into the field", async ({}, info) => {
  const { one, first } = world;
  await db.account.update({
    where: { id: first.id },
    data: { accountType: "BUSINESS" },
  });
  await db.quickReply.create({
    data: { accountId: first.id, shortcut: "price", body: "It costs 10" },
  });
  await one.reload();
  await field(one).fill("/pr");
  await one.getByRole("button", { name: "/price" }).click();
  await expect(field(one)).toHaveValue("It costs 10");
  await expect(bubble(one, "It costs 10")).toHaveCount(0);
  await shot(one, info, "021-AC10-reply-1280");
});
