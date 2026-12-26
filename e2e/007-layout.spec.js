import { expect, test } from "@playwright/test";
import notifications from "../client/src/features/notifications/messages.ts";
import search from "../client/src/features/search/messages.ts";
import { signIn, unique } from "./helpers.js";
import { addAccount, addFollow, db, publish } from "./people.js";
import { button, photo } from "./posts.js";

const { EVIDENCE } = process.env;
test.afterAll(() => db.$disconnect());

const KINDS = Object.keys(notifications.en.text);

async function setup(page) {
  const word = unique("wide");
  const me = await addAccount("layout");
  const actor = await addAccount(word, {
    profile: { displayName: "Абдураҳмони Муҳаммадҷонзода" },
  });
  const friend = await addAccount("friend_with_a_long_name");
  await addFollow(me, friend);
  await addFollow(friend, actor);
  const postId = await publish(page, me, [await photo()], {
    caption: `#${word}`,
  });
  for (const [i, kind] of KINDS.entries())
    await db.notification.create({
      data: {
        recipientId: me.id,
        actorId: actor.id,
        kind,
        targetKey: kind.startsWith("FOLLOW") ? "" : `${postId}${i}`,
        postId: kind.startsWith("FOLLOW") ? null : postId,
      },
    });
  await db.follow.create({
    data: { followerId: actor.id, followingId: me.id, status: "PENDING" },
  });
  await db.searchHistory.create({
    data: { accountId: me.id, kind: "TAG", targetKey: word },
  });
  await signIn(page, me.username);
  return { me, word };
}

for (const width of [360, 1440])
  test(`[007-AC30] notifications, search and hashtag fit ${width} px in three languages, light and dark`, async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const { me, word } = await setup(page);
    await page.setViewportSize({ width, height: 800 });
    const fits = async (name) => {
      expect(
        await page.evaluate(() =>
          [...document.querySelectorAll("button, h1, h2, main p")]
            .filter(
              (e) =>
                e.checkVisibility() &&
                !e.closest("nav, .sr-only, .line-clamp-2, .truncate") &&
                e.scrollWidth > e.clientWidth + 1 &&
                getComputedStyle(e).display !== "inline",
            )
            .map((e) => e.textContent)
            .concat(
              document.documentElement.scrollWidth > innerWidth ? "page" : [],
            ),
        ),
        name,
      ).toEqual([]);
      if (EVIDENCE)
        await page.screenshot({
          path: `changes/007-notifications-search/evidence/007-AC30-${name}.png`,
        });
    };
    for (const [language, theme] of [
      ["tg", "LIGHT"],
      ["ru", "DARK"],
      ["en", "LIGHT"],
    ]) {
      await db.profile.update({
        where: { accountId: me.id },
        data: { language, theme },
      });
      const n = notifications[language];
      const s = search[language];
      await page.goto("/notifications");
      await expect(page.locator("main li")).toHaveCount(KINDS.length);
      await expect(page.locator("html")).toHaveAttribute("lang", language);
      await fits(`notifications-${language}-${width}`);
      await button(page, n.requests).click();
      await expect(page.locator("main li")).toHaveCount(1);
      await fits(`requests-${language}-${width}`);
      await page.goto("/explore");
      await page.getByRole("searchbox").click();
      await expect(page.getByText(s.recent).first()).toBeVisible();
      await fits(`history-${language}-${width}`);
      await page.getByRole("searchbox").fill(word);
      await expect(page.locator("main h2")).toHaveCount(3);
      await fits(`search-${language}-${width}`);
      await page.goto(`/tags/${word}`);
      await expect(page.locator("main ul button")).toHaveCount(1);
      await fits(`tag-${language}-${width}`);
    }
  });

test("[007-AC30] search and notifications work with the keyboard only", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const { word } = await setup(page);
  await page.goto("/explore");
  await page.getByRole("searchbox").focus();
  await page.keyboard.type(word);
  await expect(page.locator("main h2")).toHaveCount(3);
  const focused = (name) => expect(page.locator(":focus")).toContainText(name);
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Clear text" })).toBeFocused();
  // Places ва Audio аз 017 омадаанд.
  for (const name of [
    "Top",
    "Accounts",
    "Posts",
    "Reels",
    "Tags",
    "Places",
    "Audio",
    word,
  ]) {
    await page.keyboard.press("Tab");
    await focused(name);
  }
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/${word}_\\w+$`));
  const bell = page.locator("[data-notifications]");
  await bell.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(bell).toBeFocused();
});
