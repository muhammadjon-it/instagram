import { expect, test } from "@playwright/test";
import {
  bubble,
  call,
  chatUrl,
  chatWith,
  close,
  db,
  field,
  list,
  log,
  pair,
  say,
  shot,
} from "./chats.js";
import { signIn } from "./helpers.js";
import { addAccount, addFollow } from "./people.js";
import { button } from "./posts.js";

test.use({ viewport: { width: 1280, height: 800 } });
test.afterAll(() => db.$disconnect());

test("[009-AC1] [009-AC36] the profile button and New message open the same chat", async ({
  page,
}) => {
  const me = await addAccount("me");
  const friend = await addAccount("friend", {
    profile: { displayName: "Фаррух" },
  });
  await addFollow(me, friend);
  await signIn(page, me.username);
  await page.goto("/direct");
  await expect(page.getByText("No messages yet")).toBeVisible();
  await expect(page.getByText("Your messages")).toBeVisible();
  await shot(page, "009-AC36-empty");
  await button(page, "Send message").click();
  const dialog = page.getByRole("dialog", { name: "New message" });
  await expect(button(dialog, "Chat")).toBeDisabled();
  await dialog.getByRole("textbox").fill("farrukh");
  await dialog.getByRole("radio", { name: /friend/ }).click();
  await button(dialog, "Chat").click();
  await expect(page).toHaveURL(/\/direct\/t\//);
  const url = page.url();
  await expect(
    page.getByRole("heading", { name: "Chat with Фаррух" }),
  ).toBeAttached();
  // Чати бе паём дар рӯйхат нест.
  await expect(list(page).getByText("No messages yet")).toBeVisible();

  await page.goto(`/${friend.username}`);
  await button(page, "Message").click();
  await expect(page).toHaveURL(url);
  await field(page).fill("Салом!");
  await field(page).press("Enter");
  await expect(bubble(page, "Салом!")).toBeVisible();
  await expect(list(page).getByRole("link", { name: /Фаррух/ })).toContainText(
    "You: Салом!",
  );
});

test("[009-AC5] [009-AC7] the list and the menu number change without a reload", async ({
  browser,
}) => {
  const { one, two, id } = await pair(browser);
  await one.goto("/direct");
  await expect(one.getByText("No messages yet")).toBeVisible();
  const menu = one.getByRole("navigation", { name: "Menu" }).first();
  await say(two, id, "як");
  await say(two, id, "ду");
  const row = list(one).getByRole("link", { name: /Bobur/ });
  await expect(row).toContainText("ду");
  await expect(row.getByRole("img", { name: "Unread" })).toBeVisible();
  await expect(menu.getByRole("link", { name: /Messages/ })).toContainText("1");
  await shot(one, "009-AC5-list");
  await row.click();
  await expect(bubble(one, "ду")).toBeVisible();
  await expect(
    menu.getByRole("link", { name: "Messages", exact: true }),
  ).not.toContainText("1");
  await expect(row.getByRole("img", { name: "Unread" })).toHaveCount(0);
  await close(one, two);
});

test("[009-AC6] a request: read, Accept, then answer", async ({ browser }) => {
  const { one, two, id } = await pair(browser, { accept: false });
  await say(one, id, "Мо дар конференсия вохӯрда будем");
  await two.goto("/direct");
  await expect(list(two).getByText("No messages yet")).toBeVisible();
  await two.getByRole("link", { name: "Requests (1)" }).click();
  await expect(two).toHaveURL("/direct/requests");
  await list(two).getByRole("link", { name: /Amina/ }).click();
  await expect(bubble(two, "конференсия")).toBeVisible();
  await expect(field(two)).toHaveCount(0);
  await expect(button(two, "Voice message")).toHaveCount(0);
  await shot(two, "009-AC6-request");
  await one.goto(chatUrl(id));
  await expect(log(one).locator("[data-status]")).toHaveText("Sent");
  await button(two, "Accept").click();
  await field(two).fill("Салом, ёд дорам");
  await field(two).press("Enter");
  await expect(bubble(one, "ёд дорам")).toBeVisible();
  await expect(log(one).locator("[data-status]")).toHaveText("Seen");
  await close(one, two);
});

test("[009-AC6] a request is deleted only for me, Block closes the chat", async ({
  browser,
}) => {
  const { one, two, id } = await pair(browser, { accept: false });
  await say(one, id, "реклама");
  await two.goto(chatUrl(id));
  await button(two, "Delete").click();
  await button(two.getByRole("dialog"), "Cancel").click();
  await expect(bubble(two, "реклама")).toBeVisible();
  await button(two, "Delete").click();
  await button(two.getByRole("dialog"), "Delete").click();
  await expect(two).toHaveURL("/direct/requests");
  await expect(two.getByText("No message requests")).toBeVisible();
  await say(one, id, "боз реклама");
  await list(two).getByRole("link", { name: /Amina/ }).click();
  await expect(bubble(two, "боз реклама")).toHaveCount(1);
  await expect(bubble(two, "реклама")).toHaveCount(1);
  await button(two, "Block").click();
  await button(two.getByRole("dialog"), "Block").click();
  await expect(two).toHaveURL("/direct/requests");
  await one.goto(chatUrl(id));
  await expect(
    one.getByText("You can't write to this chat right now"),
  ).toBeVisible();
  await expect(field(one)).toHaveCount(0);
  await expect(bubble(one, "боз реклама")).toBeVisible();
  await close(one, two);
});

test("[009-AC8] search finds chats by name and opens a message in its place", async ({
  browser,
}) => {
  const { one, two, id } = await pair(browser);
  await say(two, id, "Чиптаи Хуҷанд дар ҷевон аст");
  for (let i = 0; i < 45; i += 1) await say(i % 2 ? one : two, id, `сатр ${i}`);
  await one.goto("/direct");
  const search = list(one).getByRole("searchbox");
  await search.fill("bob");
  await expect(
    one.getByRole("region", { name: "Chats" }).getByRole("link"),
  ).toHaveCount(1);
  await search.fill("чизи нодаркор");
  await expect(list(one).getByText("No results found")).toBeVisible();
  // Ҳар се навишт як паёмро меёбад.
  await search.fill("chiptai khujand");
  const found = one
    .getByRole("region", { name: "Messages" })
    .last()
    .getByRole("link");
  await expect(found).toHaveCount(1);
  await shot(one, "009-AC8-search");
  await found.click();
  await expect(bubble(one, "Чиптаи Хуҷанд")).toBeInViewport();
  await expect(bubble(one, "сатр 44")).toBeAttached();
  await close(one, two);
});

test("[009-AC9] deleting a chat asks first and clears it only for me", async ({
  browser,
}) => {
  const { one, two, id } = await pair(browser);
  await say(one, id, "таърих");
  await one.goto(chatUrl(id));
  await button(one, "Chat info").click();
  await button(one, "Delete chat").click();
  await button(one.getByRole("dialog"), "Delete chat").click();
  await expect(one).toHaveURL("/direct");
  await expect(list(one).getByText("No messages yet")).toBeVisible();
  await two.goto(chatUrl(id));
  await expect(bubble(two, "таърих")).toBeVisible();
  await say(two, id, "оғози нав");
  await list(one).getByRole("link", { name: /Bobur/ }).click();
  await expect(log(one).locator("[data-message]")).toHaveCount(1);
  await close(one, two);
});

test("[009-AC9] a chat is deleted from the list, the open one is closed", async ({
  browser,
}) => {
  const { one, two, id } = await pair(browser);
  await say(two, id, "таърих");
  // Аз рӯйхат, бе кушодани чат.
  await one.goto("/direct");
  const row = list(one).getByRole("link", { name: /Bobur/ });
  const more = button(list(one), /Chat actions: Bobur/);
  await expect(row).toBeVisible();
  await one.mouse.move(0, 0);
  await expect(more.locator("..")).toHaveCSS("opacity", "0");
  await row.hover();
  await expect(more.locator("..")).toHaveCSS("opacity", "1");
  await shot(one, "009-AC9-row-menu");
  await more.click();
  const ask = async () => {
    await one.getByRole("menuitem", { name: "Delete chat" }).click();
    return one.getByRole("dialog", { name: "Delete chat?" });
  };
  await button(await ask(), "Cancel").click();
  await expect(row).toBeVisible();
  // Бо клавиатура.
  await more.focus();
  await one.keyboard.press("Enter");
  const dialog = await ask();
  await shot(one, "009-AC9-delete");
  await button(dialog, "Delete chat").click();
  await expect(row).toHaveCount(0);
  await expect(list(one).getByText("No messages yet")).toBeVisible();

  // Паёми нав чатро бе таърих бармегардонад, ва чати кушода низ аз рӯйхат нест мешавад.
  await say(two, id, "оғози нав");
  await row.click();
  await expect(log(one).locator("[data-message]")).toHaveCount(1);
  await row.hover();
  await more.click();
  await button(await ask(), "Delete chat").click();
  await expect(one).toHaveURL("/direct");
  await expect(row).toHaveCount(0);
  await two.goto(chatUrl(id));
  await expect(bubble(two, "таърих")).toBeVisible();
  await close(one, two);
});

test("[009-AC36] a lost connection shows Retry, a strange chat says nothing about itself", async ({
  browser,
  page,
}) => {
  const { one, two, id } = await pair(browser);
  await say(one, id, "махфӣ");
  await one.route("**/api/conversations?*", (route) => route.abort());
  await one.goto("/direct");
  await expect(button(one, "Try again")).toBeVisible({ timeout: 15_000 });
  await one.unroute("**/api/conversations?*");
  await button(one, "Try again").click();
  await expect(list(one).getByRole("link", { name: /Bobur/ })).toBeVisible();

  const stranger = await addAccount("stranger");
  await signIn(page, stranger.username);
  for (const chat of [id, "none"]) {
    await page.goto(chatUrl(chat));
    await expect(page.getByText("Message unavailable")).toBeVisible();
    await expect(page.getByText("Amina")).toHaveCount(0);
  }
  await close(one, two);
});

test("[009-AC5] [009-AC9] the corner button on a computer opens the chats without leaving the page", async ({
  browser,
}) => {
  const { one, two, id } = await pair(browser);
  await one.goto("/");
  const dock = one.locator("[data-messages-dock]");
  await expect(dock).toBeVisible();
  await say(two, id, "аз кунҷ");
  await expect(dock).toContainText("1");
  await dock.click();
  const panel = one.getByRole("dialog", { name: "Messages" });
  await panel.getByRole("button", { name: /Bobur/ }).click();
  await expect(bubble(panel, "аз кунҷ")).toBeVisible();
  await field(panel).fill("ҷавоб");
  await field(panel).press("Enter");
  await expect(bubble(panel, "ҷавоб")).toBeVisible();
  await expect(one).toHaveURL(/:\d+\/$/);
  await button(panel, "Back").click();
  await expect(panel.getByRole("button", { name: /Bobur/ })).toContainText(
    "You: ҷавоб",
  );
  await one.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(dock).toBeFocused();
  await expect(dock).not.toContainText("1");

  await dock.click();
  await panel.getByRole("link", { name: "Open full page" }).click();
  await expect(one).toHaveURL(/\/direct$/);
  await expect(dock).toHaveCount(0);
  await one.setViewportSize({ width: 390, height: 800 });
  await one.goto("/");
  await expect(
    one.getByRole("article").or(one.getByRole("main")).first(),
  ).toBeVisible();
  await expect(dock).toHaveCount(0);
});
