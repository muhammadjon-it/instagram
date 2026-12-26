import { expect, test } from "@playwright/test";
import messages from "../client/src/features/explore/messages.ts";
import direct from "../client/src/features/direct/messages.ts";
import {
  addAccount,
  addFollow,
  button,
  cards,
  closeOthers,
  db,
  feeds,
  filters,
  loaded,
  maker,
  openOthers,
  publishReel,
  shot,
  signIn,
  tiles,
} from "./explore.js";

test.beforeEach(closeOthers);
test.afterAll(openOthers);

// Он чи аз экран берун мебарояд. Рӯйхати лағжандаи филтрҳо ва кортҳо ба ҳисоб намеравад.
const outside = (page) =>
  page.evaluate(() =>
    [
      document.documentElement,
      ...document.querySelectorAll("main a, main button, main input"),
    ]
      .filter((el) => {
        if (el.closest(".overflow-x-auto")) return false;
        const { left, right, width } = el.getBoundingClientRect();
        const edge = Math.max(right, el.matches("html") ? el.scrollWidth : 0);
        return width >= 2 && (left < -1 || edge > window.innerWidth + 1);
      })
      .map((el) => el.outerHTML.slice(0, 120)),
  );

for (const width of [360, 1440])
  test(`[012-AC44] every new screen fits ${width} px in three languages, light and dark`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width, height: 800 });
    const { author, posts } = await maker(page, 10, { topics: ["NATURE"] });
    await publishReel(page, author, { caption: "Reel" });
    await db.profile.update({
      where: { accountId: author.id },
      data: { displayName: "Абдураҳмони Муҳаммадҷонзодаи Хуҷандӣ" },
    });
    const me = await addAccount("a_rather_long_reader_name");
    const friend = await addAccount("a_rather_long_friend_name");
    await addFollow(me, friend);
    await addFollow(friend, author);
    await db.repost.create({
      data: {
        accountId: friend.id,
        postId: posts[0].id,
        note: "Ёддошти дароз, ки ба як сатр намеғунҷад ва бояд бурида шавад",
      },
    });
    await db.favorite.create({
      data: { ownerId: me.id, targetId: friend.id },
    });
    await db.postPreference.create({
      data: { accountId: me.id, postId: posts[2].id, kind: "INTERESTED" },
    });
    await db.hiddenWord.create({
      data: { ownerId: me.id, word: "калимаидарозибефосила" },
    });
    await signIn(page, me.username);
    for (const [language, theme] of [
      ["tg", "LIGHT"],
      ["ru", "DARK"],
      ["en", "LIGHT"],
    ]) {
      const t = messages[language];
      await db.profile.update({
        where: { accountId: me.id },
        data: { language, theme },
      });
      await page.goto("about:blank");
      await signIn(page, me.username);
      const check = async (screen) => {
        await loaded(page);
        const name = `012-AC44-${screen}-${width}-${language}-${theme.toLowerCase()}`;
        expect(await outside(page), name).toEqual([]);
        await shot(page, name);
      };
      await page.goto("/");
      await expect(cards(page).first()).toContainText(
        t.repostedBy(friend.username, 0),
      );
      await check("home");
      await page.goto("/?variant=favorites");
      await expect(button(page, t.favorites.choose)).toBeVisible();
      await check("favorites");
      await page.goto("/explore");
      await expect(page.locator("main li[data-post]").first()).toBeVisible();
      await check("explore");
      await page.goto("/explore/people");
      await expect(
        page.getByRole("heading", { level: 1, name: t.suggested }),
      ).toBeVisible();
      await expect(
        page.getByRole("main").getByRole("listitem").first(),
      ).toBeVisible();
      await check("people");
      await page.goto("/settings/content");
      for (const list of ["favorites", "interested", "words", "reset"])
        await button(page, t.content.lists[list]).click();
      await expect(
        button(page, t.content.words.remove("калимаидарозибефосила")),
      ).toBeVisible();
      await expect(
        button(page, t.favorites.remove(friend.username)),
      ).toBeVisible();
      await check("settings");
      await page.goto("/direct/requests/hidden");
      await expect(
        page.getByRole("heading", { name: direct[language].hiddenTitle }),
      ).toBeVisible();
      await check("hidden-requests");
      await page.goto("/about");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await check("about");
    }
  });

test("[012-AC44] feeds, filters, the grid and lists work with the keyboard alone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const { author, posts } = await maker(page, 4);
  const me = await addAccount("me");
  await addFollow(me, author);
  await signIn(page, me.username);
  await page.goto("/");
  await expect(cards(page)).toHaveCount(4);
  await feeds(page).getByRole("link", { name: "For you" }).focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/?variant=following");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/?variant=favorites");
  const choose = button(page, "Choose accounts");
  await choose.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Favorites" });
  await button(dialog, `Add ${author.username}`).focus();
  await page.keyboard.press("Enter");
  await expect(button(dialog, `Remove ${author.username}`)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(cards(page)).toHaveCount(4);

  await page.goto("/explore");
  await expect(tiles(page)).toHaveCount(4);
  await filters(page).getByRole("link", { name: "For you" }).focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/explore?filter=trending");
  await expect(tiles(page)).toHaveCount(4);
  const first = tiles(page).first().getByRole("link");
  await first.focus();
  await page.keyboard.press("Enter");
  const post = page.getByRole("dialog");
  await expect(post).toContainText(author.username);
  await page.keyboard.press("Escape");
  await expect(post).toHaveCount(0);
  await expect(first).toBeFocused();

  await page.goto("/settings/content");
  await button(page, "Interested").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("The list is empty")).toBeVisible();
  await page.keyboard.press("Space");
  await expect(page.getByText("The list is empty")).toHaveCount(0);
  expect(posts).toHaveLength(4);
});
