import { expect, test } from "@playwright/test";
import { signIn } from "./helpers.js";
import { addAccount, addFollow, db, publish } from "./people.js";
import { button, loaded, photo } from "./posts.js";
import { shot } from "./security.js";
import { WEB } from "./slot.js";

test.use({ viewport: { width: 1280, height: 900 } });
test.afterAll(() => db.$disconnect());

let author;
let postId;
test.beforeAll(async ({ browser }) => {
  author = await addAccount("noted");
  const page = await browser.newPage({ baseURL: WEB });
  postId = await publish(page, author, [await photo()], { caption: "салом" });
  await page.close();
});
test.beforeEach(() =>
  db.notification.deleteMany({ where: { recipientId: author.id } }),
);

const notice = (actor, kind, data = {}) =>
  db.notification.create({
    data: {
      recipientId: author.id,
      actorId: actor.id,
      kind,
      targetKey: data.targetKey ?? data.postId ?? "",
      ...data,
    },
  });
const panel = (page) => page.getByRole("dialog", { name: "Notifications" });
const bell = (page) => page.locator("[data-notifications]");
const openPanel = async (page) => {
  // Пахше, ки пеш аз зинда шудани саҳифа (hydration) меояд, гум мешавад.
  await expect(async () => {
    if (!(await panel(page).isVisible())) await bell(page).click();
    await expect(panel(page)).toBeVisible({ timeout: 1000 });
  }).toPass();
  // Меню ҳангоми муш болояш васеъ мешавад ва як қисми панелро мепӯшад.
  await page.mouse.move(900, 500);
  return panel(page);
};
const daysAgo = (days) => new Date(Date.now() - days * 86_400_000);

test("[007-AC6] [007-AC7] groups, preview, and opening one lowers the count", async ({
  page,
}, info) => {
  const fan = await addAccount("fan");
  await notice(fan, "LIKE", { postId });
  await notice(fan, "FOLLOW");
  await notice(fan, "REPOST", { postId, createdAt: daysAgo(3) });
  await notice(fan, "MENTION", { postId, createdAt: daysAgo(20) });
  await notice(fan, "COMMENT", {
    postId,
    targetKey: "old",
    createdAt: daysAgo(90),
  });
  await signIn(page, author.username);
  await page.goto("/reels");
  await expect(page.getByText("unread: 5").first()).toBeAttached();
  const box = await openPanel(page);
  await expect(box.getByRole("heading", { level: 2 })).toHaveText([
    "Notifications",
    "Today",
    "This week",
    "This month",
    "Earlier",
  ]);
  // Кушодани рӯйхат ҳеҷ чизро хондашуда намекунад.
  await expect(box.getByRole("img", { name: "Unread" })).toHaveCount(5);
  await loaded(page);
  await shot(page, info, "007-panel-1280");
  await box.getByRole("link", { name: /liked your post/ }).click();
  await expect(page).toHaveURL(`/p/${postId}`);
  await expect(panel(page)).toBeHidden();
  await expect(page.getByText("unread: 4").first()).toBeAttached();
  await openPanel(page);
  await panel(page)
    .getByRole("link", { name: /started following you/ })
    .click();
  await expect(page).toHaveURL(`/${fan.username}`);
  await expect(page.getByText("unread: 3").first()).toBeAttached();
});

test("[007-AC8] a lost post shows a message and becomes read", async ({
  page,
}) => {
  const other = await addAccount("closed", { visibility: "PRIVATE" });
  const lost = await db.post.create({
    data: { authorId: other.id, state: "PUBLISHED", publishedAt: new Date() },
  });
  await notice(other, "MENTION", { postId: lost.id });
  await signIn(page, author.username);
  await page.goto("/reels");
  const box = await openPanel(page);
  await box.getByRole("button", { name: /mentioned you/ }).click();
  await expect(
    page.getByText("This post is no longer available"),
  ).toBeVisible();
  await expect(page).toHaveURL("/reels");
  await expect(page.getByText(/unread: /)).toHaveCount(0);
});

test("[007-AC9] [007-AC11] Following filter, follow back, mark all as read", async ({
  page,
}) => {
  const [friend, stranger] = [
    await addAccount("friend"),
    await addAccount("stranger"),
  ];
  await addFollow(author, friend);
  await notice(friend, "LIKE", { postId });
  await notice(stranger, "FOLLOW");
  await signIn(page, author.username);
  await page.goto("/reels");
  const box = await openPanel(page);
  await button(box, "Following").first().click();
  await expect(box.getByRole("listitem")).toHaveCount(1);
  await expect(box.getByText(friend.username)).toBeVisible();
  await button(box, "All").click();
  await expect(box.getByRole("listitem")).toHaveCount(2);
  await button(box, "Follow").click();
  await expect(
    box.getByRole("listitem").getByRole("button", { name: "Following" }),
  ).toBeVisible();
  await button(box, "Mark all as read").click();
  await expect(box.getByRole("img", { name: "Unread" })).toHaveCount(0);
  await expect(page.getByText(/unread: /)).toHaveCount(0);
  await page.reload();
  await expect(page.getByText(/unread: /)).toHaveCount(0);
});

test("[007-AC10] Requests: accept one, reject another", async ({
  page,
}, info) => {
  const owner = await addAccount("owner", { visibility: "PRIVATE" });
  const [yes, no] = [await addAccount("yes"), await addAccount("no")];
  for (const person of [yes, no]) {
    await signIn(page, person.username);
    const res = await page.request.post("/api/follows", {
      data: { followingId: owner.id },
    });
    expect(res.status()).toBe(200);
  }
  await signIn(page, owner.username);
  await page.goto("/reels");
  await expect(page.getByText("unread: 2").first()).toBeAttached();
  const box = await openPanel(page);
  await button(box, "Requests").click();
  const row = (person) =>
    box.getByRole("listitem").filter({ hasText: person.username });
  await expect(row(yes)).toBeVisible();
  await shot(page, info, "007-requests-1280");
  await button(row(yes), "Confirm").click();
  await expect(row(yes)).toHaveCount(0);
  await row(no).getByRole("button").last().click();
  await expect(box.getByText("No follow requests")).toBeVisible();
  await expect(page.getByText(/unread: /)).toHaveCount(0);
  const follows = await db.follow.findMany({
    where: { followingId: owner.id },
  });
  expect(follows.map(({ followerId, status }) => [followerId, status])).toEqual(
    [[yes.id, "ACCEPTED"]],
  );
});

test("[007-AC12] the number and an open list change without a reload", async ({
  page,
}) => {
  await page.clock.install();
  await signIn(page, author.username);
  await page.goto("/reels");
  const box = await openPanel(page);
  await expect(box.getByText("No notifications yet")).toBeVisible();
  await notice(await addAccount("late"), "LIKE", { postId });
  await page.clock.fastForward(31_000);
  await expect(page.getByText("unread: 1").first()).toBeAttached();
  await expect(box.getByText("liked your post")).toBeVisible();
});

test("[007-AC16] Skeleton, error with Retry, empty list; phone page", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, author.username);
  let answer;
  await page.route("**/api/notifications?*", async (route) => {
    await new Promise((resolve) => (answer = resolve));
    await route.fulfill({
      status: 403,
      json: { messageKey: "errors.forbidden" },
    });
  });
  await page.goto("/notifications");
  await expect(page.locator("main [data-skeleton]")).toBeVisible();
  await expect.poll(() => Boolean(answer)).toBe(true);
  answer();
  await expect(page.locator("main p[role=alert]")).toBeVisible();
  await page.unroute("**/api/notifications?*");
  await button(page, "Try again").click();
  await expect(page.getByText("No notifications yet")).toBeVisible();
  await notice(await addAccount("phone"), "LIKE", { postId });
  await page.reload();
  await expect(page.getByText("liked your post")).toBeVisible();
  await loaded(page);
  await shot(page, info, "007-page-390");
});

test("[005-AC32] [007-AC15] kinds are switched off in Settings and stay so", async ({
  page,
}, info) => {
  const me = await addAccount("quiet");
  await signIn(page, me.username);
  await page.goto("/settings/notifications");
  const toggle = (name) => page.getByRole("switch", { name, exact: true });
  await expect(page.getByRole("switch")).toHaveCount(13);
  await toggle("Likes").click();
  await toggle("Reposts").click();
  const muted = async () =>
    (await db.profile.findUnique({ where: { accountId: me.id } }))
      .mutedNotifications;
  await expect.poll(muted).toEqual(["LIKE", "REPOST"]);
  await page.reload();
  await expect(toggle("Likes")).not.toBeChecked();
  await expect(toggle("Mentions")).toBeChecked();
  await shot(page, info, "005-notifications-1280");
  await page.route("**/api/settings", (route) =>
    route.request().method() === "PATCH"
      ? route.fulfill({ status: 403, json: { messageKey: "errors.forbidden" } })
      : route.continue(),
  );
  await toggle("Mentions").click();
  await expect(toggle("Mentions")).toBeChecked();
  expect(await muted()).toEqual(["LIKE", "REPOST"]);
});
