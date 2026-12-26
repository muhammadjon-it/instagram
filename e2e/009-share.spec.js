import { expect, test } from "@playwright/test";
import { close, db, log, pair, shot, list } from "./chats.js";
import { addAccount, addFollow, publish } from "./people.js";
import { button, photo } from "./posts.js";
import { addStory } from "./stories.js";

test.use({ viewport: { width: 1280, height: 900 } });
test.afterAll(() => db.$disconnect());
const panel = (page) => page.getByRole("dialog", { name: "Share" });
const person = (page, account) =>
  panel(page).getByRole("button", { name: account.username });

test("[009-AC22] [009-AC23] [009-AC24] [009-AC25] a post goes to chosen people, the count grows", async ({
  browser,
  page,
}) => {
  const { first, second, one, two } = await pair(browser);
  const author = await addAccount("author");
  const late = await addAccount("late");
  await addFollow(first, author);
  await addFollow(first, late);
  const postId = await publish(page, author, [await photo()], {
    caption: "Кӯҳҳои Помир",
  });
  await one.goto(`/p/${postId}`);
  await button(one, "Share").click();
  // Дӯст (обунаи тарафайн) пеш аз дигарон меистад.
  await expect(
    panel(one)
      .getByRole("list", { name: "People" })
      .getByRole("button")
      .first(),
  ).toHaveAccessibleName(second.username);
  await expect(button(panel(one), "Copy link")).toBeVisible();
  await expect(button(panel(one), "Add to story")).toBeVisible();
  await shot(one, "009-AC22-panel");
  await person(one, second).click();
  await person(one, late).click();
  await expect(button(panel(one), "Copy link")).toHaveCount(0);
  await panel(one).getByRole("textbox", { name: "Message" }).fill("Бин!");
  await shot(one, "009-AC22-chosen");
  // Дар ин миён яке аз қабулкунандагон маро баст.
  await db.restriction.create({
    data: { ownerId: late.id, targetId: first.id, blocked: true },
  });
  await button(panel(one), "Send (2)").click();
  await expect(one.getByText(`Not delivered: ${late.username}`)).toBeVisible();
  await expect(one.getByRole("img", { name: "Shares: 1" })).toBeVisible();

  await two.goto("/direct");
  await two.getByRole("link", { name: /Amina/ }).click();
  const card = log(two).getByRole("link", {
    name: `Post by ${author.username}`,
  });
  await expect(card).toContainText("Кӯҳҳои Помир");
  await expect(log(two).getByText("Бин!")).toBeVisible();
  await shot(two, "009-AC23-card");
  await card.click();
  await expect(two).toHaveURL(`/p/${postId}`);

  // Муаллиф ҳисобро Private кард: барои бегона корт дигар чизе намегӯяд.
  await db.account.update({
    where: { id: author.id },
    data: { visibility: "PRIVATE" },
  });
  await two.goto("/direct");
  await two.getByRole("link", { name: /Amina/ }).click();
  await expect(log(two).getByText("Post unavailable")).toBeVisible();
  await expect(log(two).getByText(author.username)).toHaveCount(0);
  await expect(log(two).getByText("Кӯҳҳои Помир")).toHaveCount(0);
  await shot(two, "009-AC26-unavailable");
  await close(one, two);
});

test("[009-AC22] at most ten people, search finds a stranger", async ({
  page,
}) => {
  test.setTimeout(40_000);
  const me = await addAccount("me");
  const friends = [];
  for (let i = 0; i < 11; i += 1) {
    friends.push(await addAccount(`f${i}`));
    await addFollow(me, friends[i]);
  }
  const stranger = await addAccount("zulfiqor");
  const postId = await publish(page, me, [await photo()], { caption: "а" });
  await page.goto(`/p/${postId}`);
  await button(page, "Share").click();
  for (const friend of friends) await person(page, friend).click();
  await expect(page.getByText("Up to 10 people")).toBeVisible();
  await expect(button(panel(page), "Send (10)")).toBeVisible();
  await person(page, friends[0]).click();
  await panel(page).getByRole("searchbox").fill("зулфиқор");
  await person(page, stranger).click();
  await button(panel(page), "Send (10)").click();
  await expect(page.getByText("Sent", { exact: true })).toBeVisible();
  expect(await db.post.findUnique({ where: { id: postId } })).toMatchObject({
    shareCount: 10,
  });
});

test("[009-AC27] a profile goes as a card", async ({ browser }) => {
  const { second, one, two } = await pair(browser);
  const star = await addAccount("star", {
    profile: { displayName: "Ситора" },
  });
  await one.goto(`/${star.username}`);
  await button(one, "Options").click();
  await one.getByRole("menuitem", { name: "Share profile" }).click();
  await button(one, "Send in Direct").click();
  await expect(button(panel(one), "Add to story")).toHaveCount(0);
  await person(one, second).click();
  await button(panel(one), "Send").click();
  await expect(one.getByText("Sent", { exact: true })).toBeVisible();
  await two.goto("/direct");
  await two.getByRole("link", { name: /Amina/ }).click();
  await log(two)
    .getByRole("link", { name: /View profile/ })
    .last()
    .click();
  await expect(two).toHaveURL(`/${star.username}`);
  await close(one, two);
});

test("[009-AC28] a reply to a Story comes to Direct with the Story", async ({
  browser,
}) => {
  const { first, second, one, two } = await pair(browser);
  const story = await addStory(one, first);
  await two.goto(`/stories/${first.username}/${story.id}`);
  const reply = two.getByRole("textbox", { name: /Reply to amina/ });
  await reply.fill("Ин куҷост?");
  await shot(two, "009-AC28-reply");
  await reply.press("Enter");
  await expect(two.getByText("Reply sent")).toBeVisible();
  await one.goto("/direct");
  await one.getByRole("link", { name: /Bobur/ }).click();
  await expect(log(one).getByText("Ин куҷост?")).toBeVisible();
  await expect(log(one).getByText("Replied to your story")).toBeVisible();
  await expect(list(one).getByRole("link", { name: /Bobur/ })).toContainText(
    "Ин куҷост?",
  );
  await shot(one, "009-AC28-chat");
  await log(one)
    .getByRole("button", { name: `Story by ${first.username}` })
    .click();
  await expect(one.getByRole("dialog", { name: /^Stories/ })).toBeVisible();
  await one.keyboard.press("Escape");
  await db.story.update({
    where: { id: story.id },
    data: { expiresAt: new Date(Date.now() - 1000) },
  });
  await one.reload();
  await expect(log(one).getByText("Story unavailable")).toBeVisible();
  await expect(log(one).getByText("Ин куҷост?")).toBeVisible();
  await close(one, two);
});

test("[009-AC22] a Story is shared from the viewer and the Story waits", async ({
  browser,
}) => {
  const { first, second, one, two } = await pair(browser);
  const story = await addStory(two, second);
  await one.goto(`/stories/${second.username}/${story.id}`);
  await one
    .getByRole("dialog", { name: /^Stories/ })
    .getByRole("button", { name: "Share", exact: true })
    .click();
  await person(one, second).click();
  await button(panel(one), "Send").click();
  await expect(one.getByText("Sent", { exact: true })).toBeVisible();
  await one.goto("/direct");
  await one.getByRole("link", { name: /Bobur/ }).click();
  await expect(
    log(one).getByRole("button", { name: `Story by ${second.username}` }),
  ).toBeVisible();
  await close(one, two);
});
