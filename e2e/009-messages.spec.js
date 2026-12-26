import { expect, test } from "@playwright/test";
import {
  act,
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
import { button } from "./posts.js";

test.afterAll(() => db.$disconnect());
const state = (page) => log(page).locator("[data-status]").last();
const texts = (page) => log(page).locator("[data-message] p").allTextContents();

let world;
test.beforeEach(async ({ browser }) => {
  world = await pair(browser);
});
test.afterEach(() => close(world.one, world.two));

test("[009-AC10] [009-AC13] text, lines and HTML stay as typed and come to the other side", async () => {
  const { one, two, id } = world;
  await one.goto(chatUrl(id));
  await two.goto(chatUrl(id));
  await expect(button(one, "Send")).toHaveCount(0);
  await field(one).fill("   ");
  await field(one).press("Enter");
  await expect(log(one).locator("[data-message]")).toHaveCount(0);
  await field(one).fill("<b>Салом</b>");
  await field(one).press("Shift+Enter");
  await field(one).pressSequentially("сатри дуюм 👋");
  await button(one, "Send").click();
  const started = Date.now();
  await expect(bubble(two, "<b>Салом</b>\nсатри дуюм 👋")).toBeVisible();
  expect(Date.now() - started).toBeLessThan(2000);
  await expect(field(one)).toHaveValue("");
  await one.reload();
  await expect(bubble(one, "сатри дуюм")).toBeVisible();

  await field(one).fill("а".repeat(950));
  await expect(one.getByText("50 characters left")).toBeVisible();
  await field(one).fill("а".repeat(1003));
  await expect(one.getByText("3 characters too many")).toBeVisible();
  await expect(button(one, "Send")).toBeDisabled();
  // Матни навишта баъди навсозӣ мемонад.
  await field(one).fill("нимкора");
  await one.reload();
  await expect(field(one)).toHaveValue("нимкора");
});

test("[009-AC11] Sending, Sent, Delivered and Seen under the last own message", async () => {
  const { one, two, id } = world;
  await two.goto("about:blank");
  await one.goto(chatUrl(id));
  let release;
  const hold = new Promise((resolve) => (release = resolve));
  await one.route("**/api/messages", async (route) => {
    await hold;
    await route.continue();
  });
  await field(one).fill("ҳолат");
  await field(one).press("Enter");
  await expect(state(one)).toHaveText("Sending…");
  release();
  await expect(state(one)).toHaveText("Sent");
  await two.goto("/direct");
  await expect(state(one)).toHaveText("Delivered");
  await list(two).getByRole("link", { name: /Amina/ }).click();
  await expect(state(one)).toHaveText("Seen");
  await expect(log(one).locator("[data-status]")).toHaveCount(1);
  await shot(one, "009-AC11-seen");
});

test("[009-AC12] a failed message keeps the text, Retry after a lost answer makes no copy", async () => {
  const { one, two, id } = world;
  await one.goto(chatUrl(id));
  await two.goto(chatUrl(id));
  await expect(field(one)).toBeVisible();
  await one.route("**/api/messages", (route) => route.abort());
  await field(one).fill("нарафт");
  await field(one).press("Enter");
  await expect(one.getByText("Not sent")).toBeVisible();
  await shot(one, "009-AC12-failed");
  await one.unroute("**/api/messages");
  // Сервер паёмро гирифт, вале ҷавобаш гум шуд; хабари зинда нусхаро худаш мебардорад.
  await one.route("**/api/messages", async (route) => {
    await route.fetch();
    await route.abort();
  });
  await button(one, "Retry").click();
  await expect(bubble(one, "нарафт")).toHaveCount(1);
  await expect(one.getByText("Not sent")).toHaveCount(0);
  await expect(bubble(two, "нарафт")).toHaveCount(1);
  expect(await db.message.count({ where: { conversationId: id } })).toBe(1);
});

test("[009-AC13] messages, edits and unsends missed offline come in order without repeats", async () => {
  const { one, two, id } = world;
  const gone = await say(two, id, "нест мешавад");
  const changed = await say(two, id, "кӯҳна");
  await one.goto(chatUrl(id));
  await expect(bubble(one, "кӯҳна")).toBeVisible();
  await one.context().setOffline(true);
  await expect(one.getByText(/offline|No connection/i).first()).toBeVisible();
  for (const body of ["1", "2", "3"]) await say(two, id, body);
  await two.request.patch(`/api/messages/${changed.id}`, {
    data: { body: "нав" },
  });
  await two.request.delete(`/api/messages/${gone.id}`);
  await one.context().setOffline(false);
  await expect(bubble(one, "3")).toBeVisible();
  await expect.poll(() => texts(one)).toEqual(["нав", "1", "2", "3"]);
});

test("[009-AC14] a reply shows the original, a press goes to it, unsend hides it", async () => {
  const { one, two, id } = world;
  await say(two, id, "асли савол");
  for (let i = 0; i < 40; i += 1) await say(two, id, `сатр ${i}`);
  await one.goto(chatUrl(id));
  await expect(bubble(one, "сатр 39")).toBeInViewport();
  const original = await db.message.findFirst({
    where: { conversationId: id, body: "асли савол" },
  });
  await say(two, id, "ба ин ҷавоб", { replyToId: original.id });
  await expect(bubble(one, "ба ин ҷавоб")).toBeVisible();
  await act(one, "ба ин ҷавоб", "Reply");
  await expect(one.getByText("Replying to Bobur").last()).toBeVisible();
  await field(one).fill("фаҳмидам");
  await field(one).press("Enter");
  await expect(bubble(one, "фаҳмидам")).toBeVisible();
  await shot(one, "009-AC14-reply");
  await log(one)
    .getByRole("button", { name: /асли савол/ })
    .click();
  await expect(bubble(one, "асли савол")).toBeInViewport();
  await two.request.delete(`/api/messages/${original.id}`);
  await expect(bubble(one, "асли савол")).toHaveCount(0);
  await expect(log(one).getByText("Message unavailable")).toBeVisible();
});

test("[009-AC15] emoji: put, replace, take back; Copy takes only the text", async () => {
  const { one, two, id } = world;
  await one.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await say(one, id, "нусха");
  await one.goto(chatUrl(id));
  await two.goto(chatUrl(id));
  const react = async (page, emoji) => {
    await act(page, "нусха", "React");
    await page.getByRole("button", { name: emoji, exact: true }).click();
  };
  const seen = (page, emoji) =>
    log(page).getByRole("img", { name: `Reactions: ${emoji}` });
  await react(two, "❤️");
  await expect(seen(one, "❤️")).toBeVisible();
  await react(two, "😂");
  await expect(seen(one, "😂")).toBeVisible();
  await react(one, "👍");
  await expect(seen(two, "😂 👍")).toBeVisible();
  await shot(two, "009-AC15-reactions");
  await react(two, "😂");
  await expect(seen(one, "👍")).toBeVisible();
  await act(one, "нусха", "Message actions");
  await one.getByRole("menuitem", { name: "Copy" }).click();
  await expect(one.getByText("Text copied")).toBeVisible();
  expect(await one.evaluate(() => navigator.clipboard.readText())).toBe(
    "нусха",
  );
});

test("[009-AC16] [009-AC17] own message: edit, then unsend for both", async () => {
  const { one, two, id } = world;
  const old = await say(one, id, "паёми кӯҳна");
  await db.message.update({
    where: { id: old.id },
    data: { createdAt: new Date(Date.now() - 16 * 60_000) },
  });
  await say(one, id, "хато навиштам");
  await one.goto(chatUrl(id));
  await two.goto(chatUrl(id));
  await act(one, "паёми кӯҳна", "Message actions");
  await expect(one.getByRole("menuitem", { name: "Edit" })).toHaveCount(0);
  await one.keyboard.press("Escape");
  await act(one, "хато навиштам", "Message actions");
  await one.getByRole("menuitem", { name: "Edit" }).click();
  await expect(field(one)).toHaveValue("хато навиштам");
  await field(one).fill("дуруст навиштам");
  await button(one, "Save").click();
  await expect(bubble(two, "дуруст навиштам")).toBeVisible();
  await expect(two.getByText("edited")).toBeVisible();
  await expect(field(one)).toHaveValue("");
  await act(two, "дуруст навиштам", "Message actions");
  await expect(two.getByRole("menuitem")).toHaveText(["Copy", "Report"]);
  await two.keyboard.press("Escape");

  await act(one, "дуруст навиштам", "Message actions");
  await one.getByRole("menuitem", { name: "Unsend" }).click();
  await button(one.getByRole("dialog"), "Unsend").click();
  for (const page of [one, two])
    await expect(bubble(page, "дуруст навиштам")).toHaveCount(0);
});

test("[009-AC29] [009-AC30] typing and Active now", async () => {
  const { one, two, id } = world;
  await one.goto(chatUrl(id));
  await two.goto(chatUrl(id));
  await expect(one.getByText("Active now")).toBeVisible();
  await expect(field(two)).toBeVisible();
  await field(two).pressSequentially("ман…");
  await expect(log(one).getByRole("status", { name: "typing…" })).toBeVisible();
  await shot(one, "009-AC29-typing");
  await expect(log(one).getByRole("status", { name: "typing…" })).toHaveCount(
    0,
    { timeout: 7000 },
  );
  await two.goto("about:blank");
  const { id: other } = world.second;
  // Баъди 1 дақиқа ба ҷойи Online вақти охирин меояд.
  await expect
    .poll(
      async () =>
        (await db.account.findUnique({ where: { id: other } })).lastActiveAt,
    )
    .not.toBe(null);
  await db.account.update({
    where: { id: other },
    data: { lastActiveAt: new Date(Date.now() - 5 * 60_000) },
  });
  await one.reload();
  await expect(one.getByText("Active 5m ago")).toBeVisible();
});
