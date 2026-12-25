import { expect, test } from "@playwright/test";
import messages from "../client/src/features/direct/messages.ts";
import {
  bubble,
  chatUrl,
  chatWith,
  close,
  db,
  field,
  pair,
  say,
  shot,
} from "./chats.js";
import { signIn } from "./helpers.js";
import { addAccount, publish } from "./people.js";
import { button, photo } from "./posts.js";

test.afterAll(() => db.$disconnect());

const fits = (page) =>
  page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );

for (const width of [360, 1440])
  test(`[009-AC37] every Direct screen fits ${width} px in three languages, light and dark`, async ({
    browser,
  }) => {
    test.setTimeout(120_000);
    const { first, second, one, two, id } = await pair(browser, {
      b: { profile: { displayName: "Абдураҳмони Муҳаммадҷонзодаи Хуҷандӣ" } },
    });
    const postId = await publish(two, second, [await photo()], {
      caption: "пост",
    });
    await say(
      two,
      id,
      "Салом! Пагоҳ соати 9 дар назди китобхона мулоқот мекунем, фаромӯш накун.",
    );
    const message = await say(one, id, "Хуб шуд 👍");
    await say(one, id, "Калимаидарозибефосила".repeat(6), {
      replyToId: message.id,
    });
    await two.request.put(`/api/messages/${message.id}/reaction`, {
      data: { emoji: "❤️" },
    });
    await say(two, id, undefined, { card: { kind: "POST", id: postId } });
    const stranger = await addAccount("stranger");
    await signIn(two, stranger.username);
    const request = await chatWith(two, first);
    await say(two, request, "Дархост");

    await one.setViewportSize({ width, height: 800 });
    for (const [language, theme] of [
      ["tg", "LIGHT"],
      ["ru", "DARK"],
      ["en", "DARK"],
    ]) {
      const t = messages[language];
      await db.profile.update({
        where: { accountId: first.id },
        data: { language, theme },
      });
      const name = (part) => `009-AC37-${part}-${width}-${language}`;
      await one.goto("/direct");
      await expect(one.getByText(t.requestsCount(1))).toBeVisible();
      expect(await fits(one)).toBe(true);
      await shot(one, name("list"));
      await one.goto(chatUrl(id));
      await expect(one.getByText("Хуб шуд 👍").last()).toBeVisible();
      await expect(
        one.getByRole("textbox", { name: t.message }),
      ).toBeInViewport();
      expect(await fits(one)).toBe(true);
      await shot(one, name("chat"));
      await button(one, t.info.open).click();
      await expect(
        one.getByRole("heading", { name: t.info.title }),
      ).toBeVisible();
      expect(await fits(one)).toBe(true);
      await shot(one, name("info"));
      await one.goto(chatUrl(request));
      await expect(button(one, t.accept)).toBeInViewport();
      expect(await fits(one)).toBe(true);
      await shot(one, name("request"));
      await one.goto(`/p/${postId}`);
      await one
        .getByRole("article")
        .getByRole("button", { name: t.share.title, exact: true })
        .click();
      await expect(
        one.getByRole("dialog", { name: t.share.title }).getByRole("list"),
      ).toBeVisible();
      expect(await fits(one)).toBe(true);
      await shot(one, name("share"));
    }
    await close(one, two);
  });

test("[009-AC37] phone: the list and the chat are separate pages with 44 px buttons", async ({
  browser,
}) => {
  const { one, two, id } = await pair(browser);
  await say(two, id, "аз телефон");
  await one.setViewportSize({ width: 360, height: 740 });
  await one.goto("/direct");
  const row = one.locator(`a[href="${chatUrl(id)}"]`);
  await expect(one.getByText("Your messages")).toBeHidden();
  await row.click();
  await expect(bubble(one, "аз телефон")).toBeVisible();
  await expect(row).toBeHidden();
  await expect(one.getByRole("navigation", { name: "Menu" })).toHaveCount(0);
  for (const name of [
    "Chat info",
    "Emoji",
    "Photo or video",
    "Voice message",
  ]) {
    const box = await button(one, name).boundingBox();
    expect(Math.min(box.width, box.height), name).toBeGreaterThanOrEqual(44);
  }
  await one.getByRole("link", { name: "Back" }).click();
  await expect(one).toHaveURL("/direct");
  await expect(row).toBeVisible();
  await close(one, two);
});

test("[009-AC37] keyboard only: open, answer, react, edit", async ({
  browser,
}) => {
  const { one, two, id } = await pair(browser);
  await say(two, id, "клавиатура");
  await one.goto("/direct");
  const row = one.getByRole("link", { name: /Bobur/ });
  await expect(row).toBeVisible();
  await row.focus();
  await one.keyboard.press("Enter");
  await expect(field(one)).toBeFocused();
  await one.keyboard.type("ҷавоб");
  await one.keyboard.press("Enter");
  await expect(bubble(one, "ҷавоб")).toBeVisible();
  await expect(field(one)).toBeFocused();
  const more = bubble(one, "ҷавоб")
    .locator("..")
    .getByRole("button", { name: "Message actions" });
  await more.focus();
  await expect(more).toBeInViewport();
  await one.keyboard.press("Enter");
  await one.getByRole("menuitem", { name: "Edit" }).press("Enter");
  await expect(field(one)).toBeFocused();
  await one.keyboard.type(" нав");
  await one.keyboard.press("Enter");
  await expect(bubble(one, "ҷавоб нав")).toBeVisible();
  await bubble(one, "клавиатура")
    .locator("..")
    .getByRole("button", { name: "Reply" })
    .press("Enter");
  await expect(one.getByText("Replying to Bobur")).toBeVisible();
  await expect(field(one)).toBeFocused();
  await one.keyboard.press("Escape");
  await expect(one.getByText("Replying to Bobur")).toHaveCount(0);
  await close(one, two);
});
