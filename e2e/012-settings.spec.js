import { expect, test } from "@playwright/test";
import {
  addAccount,
  button,
  closeOthers,
  db,
  link,
  loaded,
  maker,
  openOthers,
  shot,
  signIn,
  tiles,
  visitor,
} from "./explore.js";
import { call } from "./chats.js";

test.use({ viewport: { width: 1280, height: 900 } });
test.beforeEach(closeOthers);
test.afterAll(openOthers);

const open = async (page, name) => {
  const head = page.getByRole("button", { name, exact: true });
  await head.click();
  await expect(head).toHaveAttribute("aria-expanded", "true");
};
const rows = (page) =>
  page
    .getByRole("main")
    .getByRole("listitem")
    .filter({ has: page.getByRole("button", { name: /^(Undo|Suggest)/ }) });

test("[012-AC33] every choice is listed in Settings and can be undone", async ({
  page,
}) => {
  const { posts, author } = await maker(page, 4);
  const refused = await addAccount("refused");
  const me = await addAccount("me");
  await signIn(page, me.username);
  await db.postPreference.createMany({
    data: [
      { accountId: me.id, postId: posts[0].id, kind: "INTERESTED" },
      { accountId: me.id, postId: posts[1].id, kind: "NOT_INTERESTED" },
      { accountId: me.id, postId: posts[2].id, kind: "NOT_INTERESTED" },
    ],
  });
  await db.hiddenPost.create({
    data: { accountId: me.id, postId: posts[3].id },
  });
  await call(page, "delete", `/profiles/${refused.id}/suggestions`).catch(
    () => {},
  );
  await page.goto("/explore");
  await expect(tiles(page)).toHaveCount(1);
  await page.goto("/settings");
  await page.getByRole("link", { name: /^Content preferences/ }).click();
  await expect(page).toHaveURL("/settings/content");
  for (const name of [
    "Favorites",
    "Interested",
    "Not interested",
    "Hidden posts",
    "Accounts not suggested",
    "Hidden words",
    "Reset recommendations",
  ])
    await expect(button(page, name)).toBeVisible();
  await shot(page, "012-AC33-sections");
  await open(page, "Interested");
  await expect(rows(page)).toHaveCount(1);
  await button(page, "Interested").click();
  await open(page, "Not interested");
  await expect(rows(page)).toHaveCount(2);
  // Нашри дигар дастнорас низ бекор мешавад.
  await db.account.update({
    where: { id: author.id },
    data: { visibility: "PRIVATE" },
  });
  await page.reload();
  await open(page, "Not interested");
  await expect(page.getByText("This post is no longer available")).toHaveCount(
    2,
  );
  await db.account.update({
    where: { id: author.id },
    data: { visibility: "PUBLIC" },
  });
  await page.reload();
  await open(page, "Not interested");
  await loaded(page);
  await shot(page, "012-AC33-not-interested");
  await rows(page).first().getByRole("button").click();
  await expect(rows(page)).toHaveCount(1);
  await rows(page).first().getByRole("button").click();
  await expect(page.getByText("The list is empty")).toBeVisible();
  await open(page, "Hidden posts");
  await rows(page).first().getByRole("button").click();
  await expect(rows(page)).toHaveCount(0);
  await open(page, "Accounts not suggested");
  await button(page, `Suggest @${refused.username} again`).click();
  await expect(rows(page)).toHaveCount(0);
  await link(page.getByRole("navigation").first(), "Search").click();
  await expect(tiles(page)).toHaveCount(4);
  expect(await db.postPreference.count({ where: { accountId: me.id } })).toBe(
    1,
  );
});

test("[012-AC34] [012-AC35] Reset asks first, then the lists start again", async ({
  page,
}) => {
  const food = await maker(page, 2, { topics: ["FOOD"] });
  const cars = await maker(page, 2, { topics: ["CARS"] });
  const me = await addAccount("me");
  await signIn(page, me.username);
  await call(page, "post", "/likes", { postId: food.posts[1].id });
  await call(page, "post", "/saves", { postId: food.posts[1].id });
  await page.goto("/explore");
  await expect(tiles(page)).toHaveCount(4);
  const order = () =>
    tiles(page).evaluateAll((all) => all.map((one) => one.dataset.post));
  const personal = await order();
  expect(personal.slice(0, 2).sort()).toEqual(
    food.posts.map(({ id }) => id).sort(),
  );
  await page.goto("/settings/content");
  await open(page, "Reset recommendations");
  await button(page, "Reset").click();
  const dialog = page.getByRole("dialog", { name: "Reset recommendations?" });
  await shot(page, "012-AC34-confirm");
  await button(dialog, "Cancel").click();
  expect(
    (await db.account.findUnique({ where: { id: me.id } })).tasteSince,
  ).toBe(null);
  await button(page, "Reset").click();
  await button(dialog, "Reset").click();
  await expect(page.getByText("Recommendations were reset")).toBeVisible();
  await link(page.getByRole("navigation").first(), "Search").click();
  await expect(tiles(page)).toHaveCount(4);
  // Мисли корбари нав: мавзӯъҳо навбат ба навбат.
  const first = (await order()).slice(0, 2);
  const isFood = (id) => food.posts.some((post) => post.id === id);
  expect(first.filter(isFood)).toHaveLength(1);
  expect(await db.like.count({ where: { accountId: me.id } })).toBe(1);
  expect(cars.posts).toHaveLength(2);
});

test("[012-AC36] [012-AC37] [012-AC39] hidden words hide a comment from everyone but its two sides", async ({
  page,
  browser,
}) => {
  const { author, posts } = await maker(page, 1);
  const writer = await addAccount("writer");
  const reader = await addAccount("reader");
  await db.comment.createMany({
    data: [
      { postId: posts[0].id, authorId: writer.id, body: "Ин СПАМ аст" },
      { postId: posts[0].id, authorId: writer.id, body: "Акси зебо" },
    ],
  });
  await signIn(page, author.username);
  await page.goto("/settings/content");
  await open(page, "Hidden words");
  await expect(page.getByText("No words yet")).toBeVisible();
  const box = page.getByRole("textbox", { name: /^Word or phrase/ });
  await button(page, "Add").click();
  await expect(page.getByText("Enter a word")).toBeVisible();
  await box.fill("спам, " + "а".repeat(51));
  await button(page, "Add").click();
  await expect(
    page.getByText("A word can have up to 50 characters"),
  ).toBeVisible();
  await box.fill("спам, рақами карта");
  await page.keyboard.press("Enter");
  await expect(button(page, "Remove “рақами карта”")).toBeVisible();
  await expect(box).toHaveValue("");
  await shot(page, "012-AC36-words");
  await page.goto(`/p/${posts[0].id}`);
  const comment = (where) =>
    where.getByRole("listitem").filter({ hasText: "СПАМ" }).first();
  await expect(comment(page)).toContainText("Hidden");
  await comment(page).scrollIntoViewIfNeeded();
  await shot(page, "012-AC37-owner");

  const [mine, other] = await Promise.all(
    [writer, reader].map((who) => visitor(browser, who)),
  );
  for (const guest of [mine, other]) await guest.goto(`/p/${posts[0].id}`);
  await expect(comment(mine)).toBeVisible();
  await expect(comment(mine)).not.toContainText("Hidden");
  await expect(other.getByText("Акси зебо")).toBeVisible();
  await expect(comment(other)).toHaveCount(0);
  await page.goto("/settings/content");
  await open(page, "Hidden words");
  await button(page, "Remove “спам”").click();
  await expect(button(page, "Remove “спам”")).toHaveCount(0);
  await other.reload();
  await expect(comment(other)).toBeVisible();
  await Promise.all([mine, other].map((guest) => guest.context().close()));
});

test("[012-AC38] [012-AC39] a request with a hidden word goes to its own folder", async ({
  page,
  browser,
}) => {
  const me = await addAccount("me");
  const bad = await addAccount("bad");
  const good = await addAccount("good");
  await signIn(page, me.username);
  await call(page, "post", "/hidden-words", { words: ["фиреб"] });
  for (const [who, text] of [
    [bad, "Ин фиреб нест"],
    [good, "Салом, дӯстам"],
  ]) {
    const guest = await visitor(browser, who);
    const { id } = await call(guest, "post", "/conversations", {
      accountId: me.id,
    });
    await call(guest, "post", "/messages", {
      conversationId: id,
      clientMessageId: `h${id}`,
      body: text,
    });
    await guest.goto(`/direct/t/${id}`);
    await expect(guest.getByRole("log")).toContainText(text);
    await expect(guest.getByText(/hidden/i)).toHaveCount(0);
    await guest.context().close();
  }
  await page.goto("/direct/requests");
  await expect(page.getByText(good.username)).toBeVisible();
  await expect(page.getByText(bad.username)).toHaveCount(0);
  await link(page, "Hidden requests (1)").click();
  await expect(page).toHaveURL("/direct/requests/hidden");
  await expect(page.getByText(bad.username)).toBeVisible();
  await expect(page.getByText(good.username)).toHaveCount(0);
  await shot(page, "012-AC38-hidden-requests");
  await page.getByRole("link", { name: new RegExp(bad.username) }).click();
  await expect(page.getByRole("log")).toContainText("фиреб");
  await button(page, "Accept").click();
  await page.goto("/direct");
  await expect(page.getByText(bad.username).first()).toBeVisible();
});
