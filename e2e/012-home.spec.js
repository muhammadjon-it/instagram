import { expect, test } from "@playwright/test";
import {
  addAccount,
  addFollow,
  button,
  cards,
  closeOthers,
  copyPost,
  db,
  feeds,
  item,
  link,
  loaded,
  maker,
  openOthers,
  shot,
  signIn,
} from "./explore.js";

test.use({ viewport: { width: 1280, height: 900 } });
test.beforeEach(closeOthers);
test.afterAll(openOthers);

const authors = (page) =>
  cards(page).evaluateAll((all) => all.map((card) => card.dataset.post));
const options = (card) => button(card, "Post options").click();
const people = (page) =>
  page.getByRole("main").getByRole("region", { name: "Suggested for you" });

test("[012-AC1] [012-AC2] [012-AC5] [012-AC7] three feeds, repost line and Follow in the header", async ({
  page,
}) => {
  const friend = await maker(page, 1);
  const stranger = await maker(page, 2);
  const reader = await addAccount("reader");
  await addFollow(reader, friend.author);
  await db.repost.create({
    data: {
      accountId: friend.author.id,
      postId: stranger.posts[1].id,
      note: "Инро бинед",
    },
  });
  await signIn(page, reader.username);
  await page.goto("/");
  await expect(link(feeds(page), "For you")).toHaveAttribute(
    "aria-current",
    "page",
  );
  // Аввал обуна, баъд бознашри ӯ, баъд дигар тавсияҳо.
  await expect(cards(page)).toHaveCount(3);
  expect(await authors(page)).toEqual([
    friend.posts[0].id,
    stranger.posts[1].id,
    stranger.posts[0].id,
  ]);
  const reposted = cards(page).nth(1);
  await expect(reposted).toContainText(`@${friend.author.username} reposted`);
  await expect(reposted).toContainText("Инро бинед");
  await expect(button(cards(page).first(), "Follow")).toHaveCount(0);
  await loaded(page);
  await reposted.scrollIntoViewIfNeeded();
  await shot(page, "012-AC5-for-you-repost");
  await button(reposted, "Follow").click();
  await expect(button(reposted, "Following")).toBeVisible();
  await expect(button(cards(page).nth(2), "Following")).toBeVisible();
  await button(reposted, "Following").click();
  await expect(button(reposted, "Follow")).toBeVisible();

  await link(feeds(page), "Following").click();
  await expect(page).toHaveURL("/?variant=following");
  await expect(cards(page)).toHaveCount(1);
  await page.reload();
  await expect(link(feeds(page), "Following")).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(cards(page)).toHaveCount(1);
  await expect(cards(page).getByText("reposted")).toHaveCount(0);
  await link(feeds(page), "Favorites").click();
  await expect(page).toHaveURL("/?variant=favorites");
  await expect(button(page, "Choose accounts")).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL("/?variant=following");
  await expect(cards(page)).toHaveCount(1);
  await link(page.getByRole("navigation").first(), "Home").click();
  await expect(page).toHaveURL("/");
  await expect(cards(page)).toHaveCount(3);
});

test("[012-AC7] Follow on a post of an account that became private shows Requested", async ({
  page,
}) => {
  const { author } = await maker(page, 1);
  const reader = await addAccount("reader");
  await signIn(page, reader.username);
  await page.goto("/");
  await expect(button(cards(page), "Follow")).toBeVisible();
  await db.account.update({
    where: { id: author.id },
    data: { visibility: "PRIVATE" },
  });
  await button(cards(page), "Follow").click();
  await expect(button(cards(page), "Requested")).toBeVisible();
});

test("[012-AC8] [012-AC16] suggested accounts after the third post, a new user sees what to do", async ({
  page,
}) => {
  const { author, posts } = await maker(page, 5);
  const other = await addAccount("other", {
    profile: { displayName: "Дӯсти нав" },
  });
  const reader = await addAccount("reader");
  await addFollow(reader, author);
  await addFollow(author, other);
  await addFollow(other, reader);
  await signIn(page, reader.username);
  await page.goto("/");
  await expect(cards(page)).toHaveCount(5);
  const block = people(page);
  await block.scrollIntoViewIfNeeded();
  await expect(block).toContainText(other.username);
  await expect(block).toContainText(`Followed by @${author.username}`);
  // Блок байни пости сеюм ва чорум аст.
  const y = async (box) => (await box.boundingBox()).y;
  const card = (post) => page.locator(`[data-post="${post.id}"]`);
  expect(await y(block)).toBeGreaterThan(await y(card(posts[2])));
  expect(await y(block)).toBeLessThan(await y(card(posts[3])));
  await loaded(page);
  await shot(page, "012-AC8-people-block");
  await button(block, `Don't suggest @${other.username}`).click();
  await expect(block).toContainText("will not be suggested");
  await button(block, "Undo").click();
  await expect(link(block, "See all")).toBeVisible();
  await button(
    block.getByRole("listitem").filter({ hasText: other.username }),
    "Follow",
  ).click();
  await expect
    .poll(() => db.follow.count({ where: { followerId: reader.id } }))
    .toBe(2);

  await db.account.updateMany({ data: { visibility: "PRIVATE" } });
  const fresh = await addAccount("fresh");
  await addFollow(other, fresh);
  await page.goto("about:blank");
  await signIn(page, fresh.username);
  await page.goto("/");
  await expect(page.getByText("No posts yet")).toBeVisible();
  await expect(people(page)).toContainText(other.username);
  await loaded(page);
  await shot(page, "012-AC8-new-user");
  await button(page, "Create a post").click();
  await expect(page.getByRole("dialog", { name: "New post" })).toBeVisible();
  await page.keyboard.press("Escape");
  await link(page.getByRole("main"), "Find people").click();
  await expect(page).toHaveURL("/explore");
});

test("[012-AC9] every feed keeps its own place, error, new posts and end", async ({
  page,
}) => {
  const friend = await maker(page, 12);
  const reader = await addAccount("reader");
  await addFollow(reader, friend.author);
  await signIn(page, reader.username);
  await page.clock.install();
  const top = async (nth) =>
    Math.round((await cards(page).nth(nth).boundingBox())?.y ?? Infinity);
  const read = async (nth) => {
    await cards(page).nth(nth).scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    return top(nth);
  };
  const same = (nth, value) =>
    expect.poll(async () => Math.abs((await top(nth)) - value)).toBeLessThan(5);

  await page.goto("/");
  await expect(cards(page)).toHaveCount(10);
  const home = await read(6);
  const fail = /\/api\/feed\?variant=following/;
  await page.route(fail, (route) => route.fulfill({ status: 400, json: {} }));
  // Кнопкаҳо дар боло мемонанд: клавиатура ба онҳо мерасад.
  await link(feeds(page), "Following").dispatchEvent("click");
  await expect(button(page, "Try again")).toBeVisible();
  await page.unroute(fail);
  await button(page, "Try again").click();
  await expect(cards(page)).toHaveCount(10);
  const second = await read(3);
  await link(feeds(page), "For you").dispatchEvent("click");
  await same(6, home);
  await link(feeds(page), "Following").dispatchEvent("click");
  await same(3, second);

  await copyPost(friend.posts[0], friend.author, { caption: "тоза" });
  await expect(async () => {
    await page.clock.fastForward(31_000);
    await expect(button(page, "New posts")).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 10_000 });
  await button(page, "New posts").click();
  await expect(cards(page).first()).toContainText("тоза");
  await cards(page).last().scrollIntoViewIfNeeded();
  await expect(cards(page)).toHaveCount(13);
  await expect(page.getByText("You're all caught up")).toBeAttached();
});

test("[012-AC10] [012-AC11] [012-AC12] Favorites from the menu, from the feed and after unfollow", async ({
  page,
}) => {
  const one = await maker(page, 1);
  const two = await maker(page, 1);
  const reader = await addAccount("reader");
  for (const { author } of [one, two]) await addFollow(reader, author);
  await signIn(page, reader.username);
  await page.goto("/?variant=following");
  await expect(cards(page)).toHaveCount(2);
  await options(page.locator(`[data-post="${one.posts[0].id}"]`));
  await item(page, "Add to favorites").click();
  await expect(page.getByText("Added to favorites")).toBeVisible();
  await link(feeds(page), "Favorites").click();
  await expect(cards(page)).toHaveCount(1);
  await expect(cards(page)).toContainText(one.author.username);

  await button(page, "Edit the list").click();
  const dialog = page.getByRole("dialog", { name: "Favorites" });
  await button(dialog, `Add ${two.author.username}`).click();
  await expect(button(dialog, `Remove ${two.author.username}`)).toBeVisible();
  await loaded(page);
  await shot(page, "012-AC10-favorites-dialog");
  await page.keyboard.press("Escape");
  await expect(cards(page)).toHaveCount(2);
  await loaded(page);
  await shot(page, "012-AC11-favorites-feed");
  expect(
    await db.notification.count({ where: { recipientId: two.author.id } }),
  ).toBe(0);

  const second = page.locator(`[data-post="${two.posts[0].id}"]`);
  await options(second);
  await item(page, "Remove from favorites").click();
  await expect(cards(page)).toHaveCount(1);
  await options(cards(page).first());
  await item(page, "Unfollow").click();
  await expect(cards(page)).toHaveCount(0);
  expect(await db.favorite.count({ where: { ownerId: reader.id } })).toBe(0);
  await page.reload();
  await expect(button(page, "Choose accounts")).toBeVisible();
  await shot(page, "012-AC11-favorites-empty");
});

test("[012-AC30] [012-AC31] [012-AC32] taste menu answers in the feed with Undo", async ({
  page,
}) => {
  const { author, posts } = await maker(page, 3);
  const friend = await maker(page, 1);
  const reader = await addAccount("reader");
  await addFollow(reader, friend.author);
  await signIn(page, reader.username);
  await page.goto("/");
  await expect(cards(page)).toHaveCount(4);
  const post = page.locator(`[data-post="${posts[0].id}"]`);
  const kinds = () =>
    db.postPreference
      .findMany({ where: { accountId: reader.id } })
      .then((rows) => rows.map(({ kind }) => kind));
  await options(post);
  for (const name of [
    "Interested",
    "Not interested",
    "Don't suggest this account",
    "Hide",
    "Report",
  ])
    await expect(item(page, name)).toBeVisible();
  await shot(page, "012-AC30-menu");
  await item(page, "Cancel").click();
  expect(await kinds()).toEqual([]);

  await options(post);
  await item(page, "Interested").click();
  await expect(
    page.getByText("You will see more posts like this"),
  ).toBeVisible();
  await expect(post).toBeVisible();
  await button(page, "Undo").click();
  await expect.poll(kinds).toEqual([]);

  await options(post);
  await item(page, "Not interested").click();
  await expect(post).toHaveCount(0);
  await expect(
    page.getByText("You will see fewer posts like this"),
  ).toBeVisible();
  await expect(button(page, "Undo")).toBeFocused();
  await shot(page, "012-AC30-note");
  await button(page, "Undo").click();
  await expect(post).toBeVisible();

  // Ҳамаи нашрҳои он ҳисоб аз тавсия мераванд, обуна мемонад.
  await options(post);
  await item(page, "Don't suggest this account").click();
  await expect(cards(page)).toHaveCount(1);
  await page.reload();
  await expect(cards(page)).toHaveCount(1);
  await expect(cards(page)).toContainText(friend.author.username);
  await options(cards(page).first());
  await item(page, "Don't suggest this account").click();
  await expect(
    page.getByText("Posts from this account will not be suggested"),
  ).toBeVisible();
  await page.goto("/?variant=following");
  await expect(cards(page)).toHaveCount(1);

  await page.goto(`/p/${posts[1].id}`);
  await options(cards(page).first());
  await item(page, "Hide").click();
  await expect(cards(page)).toHaveCount(0);
  await expect(
    page.getByText("The post is hidden from your feed"),
  ).toBeVisible();
  await button(page, "Undo").click();
  await expect(cards(page).first()).toContainText(author.username);
});
