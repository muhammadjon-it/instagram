import { expect, test } from "@playwright/test";
import { signIn } from "./helpers.js";
import { addAccount, addFollow, db, publish } from "./people.js";
import { button, cards, photo, video } from "./posts.js";
import {
  addStory,
  bar,
  HOUR,
  position,
  ring,
  share,
  shot,
  toast,
  viewer,
} from "./stories.js";

test.use({ viewport: { width: 1280, height: 900 } });
test.afterAll(() => db.$disconnect());

async function people(...names) {
  const list = [];
  for (const name of names) list.push(await addAccount(name));
  return list;
}
const open = (page, name) =>
  bar(page).getByRole("button", { name: new RegExp(`^Story by ${name}`) });

test("[008-AC19] [008-AC20] [008-AC24] [008-AC25] [008-AC29] the bar opens Stories in order, seen rings stay after reload", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const [ali, vali, me] = await people("old", "fresh", "reader");
  await addFollow(me, ali);
  await addFollow(me, vali);
  await db.closeFriend.create({ data: { ownerId: vali.id, friendId: me.id } });
  await addStory(page, ali, { age: 5 * HOUR });
  await addStory(page, ali, { age: 4 * HOUR });
  await addStory(page, vali, { age: HOUR, audience: "CLOSE_FRIENDS" });
  await signIn(page, me.username);
  await page.goto("/?variant=following");

  const items = bar(page).getByRole("listitem");
  await expect(items).toHaveCount(3);
  await expect(items.nth(0)).toContainText("Your story");
  await expect(items.nth(1)).toContainText(vali.username);
  await expect(items.nth(2)).toContainText(ali.username);
  await expect(ring(items.nth(1))).toHaveAttribute("data-ring", "CLOSE");
  await expect(ring(items.nth(2))).toHaveAttribute("data-ring", "NEW");
  await expect(
    button(items.nth(1), `Story by ${vali.username}: new, for close friends`),
  ).toBeVisible();
  await shot(page, "008-AC19-bar");

  await open(page, vali.username).click();
  await expect(position(page, 1, 1)).toBeVisible();
  await expect(viewer(page)).toContainText("1h");
  await expect(
    viewer(page).getByRole("img", { name: "Close Friends" }),
  ).toBeVisible();
  await expect
    .poll(() => db.storyView.count({ where: { accountId: me.id } }))
    .toBe(1);
  await page.keyboard.press("ArrowRight");
  await expect(position(page, 1, 2)).toBeVisible();
  await expect(viewer(page)).toContainText("5h");
  await shot(page, "008-AC24-viewer");
  await page.keyboard.press("ArrowRight");
  await expect(position(page, 2, 2)).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(position(page, 1, 2)).toBeVisible();
  await button(viewer(page), "Next story").click();
  await expect(position(page, 2, 2)).toBeVisible();
  await expect
    .poll(() => db.storyView.count({ where: { accountId: me.id } }))
    .toBe(3);
  // Баъди охирин Story-и навор тамошогар баста мешавад.
  await button(viewer(page), "Next story").click();
  await expect(viewer(page)).toHaveCount(0);
  await page.reload();
  await expect(ring(items.nth(1))).toHaveAttribute("data-ring", "SEEN_CLOSE");
  await expect(ring(items.nth(2))).toHaveAttribute("data-ring", "SEEN");
  await shot(page, "008-AC20-seen");
});

test("[008-AC24] starts at the first unseen Story, or at the start when all are seen", async ({
  page,
}) => {
  test.setTimeout(40_000);
  const [ali, me] = await people("author", "reader");
  const first = await addStory(page, ali, { age: 3 * HOUR });
  const second = await addStory(page, ali, { age: 2 * HOUR });
  const see = (story) =>
    db.storyView.create({ data: { storyId: story.id, accountId: me.id } });
  await see(first);
  await signIn(page, me.username);
  await page.goto(`/${ali.username}`);
  const photoRing = page.locator("header").getByRole("button", {
    name: /^Story by/,
  });
  await photoRing.click();
  await expect(position(page, 2, 2)).toBeVisible();
  await expect
    .poll(() => db.storyView.count({ where: { storyId: second.id } }))
    .toBe(1);
  await page.keyboard.press("Escape");
  await expect(viewer(page)).toHaveCount(0);
  await expect(photoRing).toBeFocused();
  await page.reload();
  await photoRing.click();
  await expect(position(page, 1, 2)).toBeVisible();
});

test("[008-AC24] [008-AC26] [008-AC52] time runs 5 seconds and every pause keeps the place", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const [ali, me] = await people("author", "reader");
  await addStory(page, ali, { age: HOUR });
  await addStory(page, ali);
  await signIn(page, me.username);
  await page.goto(`/${ali.username}`);
  await page.locator("header [data-ring]").click();
  await expect.poll(() => share(page)).toBeGreaterThan(0.05);

  const stands = async () => {
    const before = await share(page);
    await page.waitForTimeout(400);
    expect(await share(page)).toBeCloseTo(before, 2);
    return before;
  };
  await page.keyboard.press("Space");
  await expect(button(viewer(page), "Play")).toBeVisible();
  const stopped = await stands();
  // Бастани меню Pause-и дастиро намебардорад.
  await button(viewer(page), "Story options").click();
  await expect(page.getByRole("menu")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  expect(await stands()).toBeCloseTo(stopped, 2);
  await button(viewer(page), "Play").click();
  await expect.poll(() => share(page)).toBeGreaterThan(stopped);

  // Меню бе Pause-и дастӣ: таваққуф ва давом аз ҳамон ҷо.
  await button(viewer(page), "Story options").click();
  await expect(page.getByRole("menu")).toBeVisible();
  const inMenu = await stands();
  await page.keyboard.press("Escape");
  await expect.poll(() => share(page)).toBeGreaterThan(inMenu);

  // Нигоҳ доштан: Story меистад ва иваз намешавад.
  const zone = await page.locator("[data-zone=next]").boundingBox();
  await page.mouse.move(zone.x + zone.width / 2, zone.y + zone.height / 2);
  await page.mouse.down();
  await stands();
  await page.mouse.up();
  await expect(position(page, 1, 2)).toBeVisible();

  // Варақаи дигари браузер.
  const hide = (hidden) =>
    page.evaluate((value) => {
      Object.defineProperty(document, "hidden", {
        value,
        configurable: true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);
  await hide(true);
  await stands();
  await hide(false);
  await expect(position(page, 2, 2)).toBeVisible({ timeout: 7000 });
  const started = Date.now();
  // Аз профил баъди охирин Story тамошогар баста мешавад.
  await expect(viewer(page)).toHaveCount(0, { timeout: 8000 });
  expect(Date.now() - started).toBeGreaterThan(4000);
});

test("[008-AC13] [008-AC14] [008-AC15] [008-AC16] [008-AC31] answers and like are kept", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const [ali, vali, me] = await people("author", "voter", "reader");
  const story = await addStory(page, ali, {
    elements: [
      { kind: "POLL", question: "Tea?", options: ["Yes", "No"], y: 0 },
      { kind: "SLIDER", emoji: "🔥", question: "How hot?", y: 0.5 },
      { kind: "QUESTION", question: "Ask me", y: 1 },
    ],
  });
  const [poll, slider] = ["POLL", "SLIDER"].map((kind) =>
    story.elements.find((element) => element.kind === kind),
  );
  await db.storyAnswer.createMany({
    data: [
      { elementId: poll.id, accountId: vali.id, slot: "", choice: 1 },
      { elementId: slider.id, accountId: vali.id, slot: "", value: 100 },
    ],
  });
  await signIn(page, me.username);
  await page.goto(`/stories/${ali.username}/${story.id}`);
  await button(viewer(page), "Pause").click();
  await expect(viewer(page)).not.toContainText("%");
  await button(viewer(page), "Vote: Yes").click();
  const options = page.locator("[data-option]");
  await expect(options.nth(0)).toContainText("50%");
  await expect(options.nth(0)).toContainText("your choice");
  await expect(options.nth(1)).toContainText("50%");

  const range = viewer(page).getByRole("slider", { name: "How hot?" });
  const box = await range.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(viewer(page)).toContainText(/Your answer: (49|50|51)%/);
  await expect(viewer(page)).toContainText(/Average: 7[456]%/);

  // Хато: матн мемонад, такрор як сабт месозад.
  const field = viewer(page).getByRole("textbox", { name: "Write an answer" });
  await field.fill("How are you?");
  await page.context().setOffline(true);
  await button(viewer(page), "Send").click();
  await expect(toast(page, /connect/)).toBeVisible();
  await expect(field).toHaveValue("How are you?");
  await page.context().setOffline(false);
  // Дар майдон тугмаҳои тамошогар кор намекунанд.
  await field.focus();
  await page.keyboard.press("ArrowRight");
  await expect(field).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(viewer(page)).toContainText("Answer sent");
  await shot(page, "008-AC13-answers");
  expect(
    await db.storyAnswer.count({
      where: { accountId: me.id, slot: { not: "" } },
    }),
  ).toBe(1);

  const like = button(viewer(page), "Like");
  await like.click();
  await expect(like).toHaveAttribute("aria-pressed", "true");
  await expect
    .poll(() =>
      db.storyView.count({
        where: { accountId: me.id, likedAt: { not: null } },
      }),
    )
    .toBe(1);
  await page.context().setOffline(true);
  await like.click();
  await expect(like).toHaveAttribute("aria-pressed", "true");
  await page.context().setOffline(false);
  await page.reload();
  await expect(like).toHaveAttribute("aria-pressed", "true");
  await expect(options.nth(0)).toContainText("your choice");
});

test("[008-AC17] [008-AC30] [008-AC33] the author sees viewers, likes and answers, then deletes the Story", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const [ali, vali, nodir] = await people("author", "fan", "quiet");
  const story = await addStory(page, ali, {
    elements: [
      { kind: "POLL", options: ["Yes", "No"], y: 0 },
      { kind: "QUESTION", question: "Ask me", y: 1 },
    ],
  });
  await signIn(page, ali.username);
  await page.goto(`/stories/${ali.username}/${story.id}`);
  await button(viewer(page), "Viewers: 0").click();
  await expect(page.getByText("Nobody has seen it yet")).toBeVisible();
  await page.keyboard.press("Escape");
  // Муаллиф худаш овоз намедиҳад.
  await expect(viewer(page).getByRole("button", { name: /^Vote/ })).toHaveCount(
    0,
  );
  const [poll, question] = ["POLL", "QUESTION"].map((kind) =>
    story.elements.find((element) => element.kind === kind),
  );
  await db.storyView.createMany({
    data: [
      { storyId: story.id, accountId: nodir.id },
      { storyId: story.id, accountId: vali.id, likedAt: new Date() },
    ],
  });
  await db.storyAnswer.createMany({
    data: [
      { elementId: poll.id, accountId: vali.id, slot: "", choice: 1 },
      {
        elementId: question.id,
        accountId: vali.id,
        slot: "a",
        text: "<b>Hello</b>",
      },
    ],
  });
  await page.reload();
  await button(viewer(page), "Viewers: 2").click();
  const list = page.getByRole("dialog", { name: "Viewers" });
  await expect(list.getByRole("listitem")).toHaveCount(2);
  await expect(
    list
      .getByRole("listitem")
      .filter({ hasText: vali.username })
      .getByRole("img", { name: "liked" }),
  ).toBeVisible();
  await shot(page, "008-AC30-viewers");
  await button(list, "Votes").click();
  const votes = page.getByRole("dialog", { name: "Votes" });
  await expect(votes.getByRole("listitem").nth(1)).toContainText("No100%");
  await expect(votes).toContainText(vali.username);
  await button(votes, "Answers").click();
  const answers = page.getByRole("dialog", { name: "Answers" });
  // Матн ҳамчун HTML иҷро намешавад.
  await expect(answers).toContainText("<b>Hello</b>");
  await shot(page, "008-AC17-answers");
  await page.keyboard.press("Escape");

  await button(viewer(page), "Story options").click();
  await page.getByRole("menuitem", { name: "Delete", exact: true }).click();
  await button(
    page.getByRole("dialog", { name: "Delete story?" }),
    "Delete",
  ).click();
  await expect(toast(page, "Story deleted")).toBeVisible();
  await expect(viewer(page)).toHaveCount(0);
  expect(await db.story.count({ where: { id: story.id } })).toBe(0);
  expect(await db.media.count({ where: { id: story.mediaId } })).toBe(0);
});

test("[008-AC8] [008-AC9] [008-AC10] [008-AC18] link, mention and post card, also when the post is gone", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const [ali, vali, me] = await people("author", "friend", "reader");
  const postId = await publish(page, vali, [await photo()], {
    caption: "secret caption",
  });
  const story = await addStory(page, ali, {
    postId,
    elements: [
      { kind: "LINK", url: "https://www.example.com/a?b=1", y: 0 },
      { kind: "MENTION", accountId: vali.id, y: 1 },
    ],
  });
  const path = `/stories/${ali.username}/${story.id}`;
  await signIn(page, me.username);
  await page.goto(path);
  await button(viewer(page), "Pause").click();
  const link = viewer(page).getByRole("link", {
    name: "Open example.com in a new tab",
  });
  await expect(link).toHaveAttribute("href", "https://www.example.com/a?b=1");
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", /noopener/);
  await expect(link).toContainText("example.com");
  await shot(page, "008-AC9-post-card");
  await viewer(page)
    .getByRole("link", { name: `Open post by ${vali.username}` })
    .click();
  await expect(page).toHaveURL(`/p/${postId}`);
  await page.goto(path);
  await viewer(page)
    .getByRole("link", { name: `@${vali.username}` })
    .click();
  await expect(page).toHaveURL(`/${vali.username}`);
  await db.post.update({
    where: { id: postId },
    data: { state: "ARCHIVED" },
  });
  await page.goto(path);
  await expect(viewer(page)).toContainText("This post is unavailable");
  await expect(viewer(page)).not.toContainText("secret caption");
  await expect(position(page, 1, 1)).toBeVisible();
  await shot(page, "008-AC10-post-gone");
});

test("[008-AC24] [008-AC27] a video plays its whole length and the sound choice is remembered", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const [ali, me] = await people("author", "reader");
  const file = await video();
  await addStory(page, ali, { file, age: HOUR });
  await addStory(page, ali, { file });
  await signIn(page, me.username);
  await page.goto(`/${ali.username}`);
  await page.locator("header [data-ring]").click();
  const player = viewer(page).locator("video");
  await expect.poll(() => share(page)).toBeGreaterThan(0.05);
  await button(viewer(page), "Mute").click();
  await expect.poll(() => player.evaluate((v) => v.muted)).toBe(true);
  await button(viewer(page), "Pause").click();
  await expect.poll(() => player.evaluate((v) => v.paused)).toBe(true);
  const time = await player.evaluate((v) => v.currentTime);
  await button(viewer(page), "Play").click();
  await expect
    .poll(() => player.evaluate((v) => v.currentTime))
    .toBeGreaterThan(time);
  await expect(position(page, 2, 2)).toBeVisible({ timeout: 8000 });
  await expect(button(viewer(page), "Unmute")).toBeVisible();
  await expect.poll(() => player.evaluate((v) => v.muted)).toBe(true);
});

test("[008-AC27] when the browser refuses sound the video starts muted", async ({
  page,
}) => {
  const [ali, me] = await people("author", "reader");
  const story = await addStory(page, ali, { file: await video() });
  await signIn(page, me.username);
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      return this.muted
        ? play.call(this)
        : Promise.reject(new DOMException("no", "NotAllowedError"));
    };
  });
  await page.goto(`/stories/${ali.username}/${story.id}`);
  await expect(button(viewer(page), "Unmute")).toBeVisible();
  await expect.poll(() => share(page)).toBeGreaterThan(0);
});

test("[008-AC28] a slow file holds the time, a lost one offers Retry and the next Story", async ({
  page,
}) => {
  test.setTimeout(40_000);
  const [ali, me] = await people("author", "reader");
  const story = await addStory(page, ali, { age: HOUR });
  await addStory(page, ali);
  await signIn(page, me.username);
  let answer;
  const waiting = new Promise((resolve) => (answer = resolve));
  let fail = false;
  await page.route(`**/api/media/${story.mediaId}*`, async (route) => {
    if (fail) return route.abort();
    await waiting;
    return route.abort();
  });
  await page.goto(`/${ali.username}`);
  await page.locator("header [data-ring]").click();
  await expect(
    viewer(page).getByRole("status", { name: "Loading story" }),
  ).toBeVisible();
  await page.waitForTimeout(500);
  expect(await share(page)).toBe(0);
  answer();
  fail = true;
  await expect(viewer(page).getByRole("alert")).toHaveText(
    "The story file could not be opened",
  );
  await shot(page, "008-AC28-error");
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await button(viewer(page), "Try again").click();
  await expect.poll(() => share(page)).toBeGreaterThan(0);
  await expect(viewer(page).getByRole("alert")).toHaveCount(0);
});

test("[008-AC34] [008-AC35] [008-AC36] direct link opens the Story, a lost right gives one message", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const [ali, me] = await people("author", "reader");
  const ended = await addStory(page, ali, { age: 25 * HOUR });
  const secret = await db.story.create({
    data: {
      authorId: ali.id,
      audience: "CLOSE_FRIENDS",
      state: "PUBLISHED",
      publishedAt: new Date(),
      expiresAt: new Date(Date.now() + HOUR),
    },
  });
  const story = await addStory(page, ali);
  await signIn(page, me.username);
  const path = (id) => `/stories/${ali.username}/${id}`;
  for (const id of [ended.id, secret.id, "no-such-story"]) {
    await page.goto(path(id));
    await expect(page.getByRole("dialog").getByRole("alert")).toHaveText(
      "This story is unavailable",
    );
  }
  await shot(page, "008-AC34-unavailable");
  await page.goto(path(story.id));
  await expect(position(page, 1, 1)).toBeVisible();
  await button(viewer(page), "Pause").click();
  await expect
    .poll(() => db.storyView.count({ where: { storyId: story.id } }))
    .toBe(1);
  // Ҳуқуқ ҳангоми тамошо гум мешавад.
  await db.restriction.create({
    data: { ownerId: ali.id, targetId: me.id, blocked: true },
  });
  await button(viewer(page), "Like").click();
  await expect(viewer(page).getByRole("alert")).toHaveText(
    "This story is unavailable",
  );
  await expect(button(viewer(page), "Next story").first()).toBeVisible();
});

test("[008-AC22] only Your story without others, an error of the bar does not stop the feed", async ({
  page,
}) => {
  const [ali, me] = await people("author", "reader");
  await publish(page, ali, [await photo()], { caption: "in the feed" });
  await addFollow(me, ali);
  await signIn(page, me.username);
  await page.route("**/api/stories/bar*", (route) => route.abort());
  await page.goto("/?variant=following");
  await expect(cards(page)).toHaveCount(1);
  await expect(button(page, "Try again")).toBeVisible();
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await button(page, "Try again").click();
  await expect(bar(page).getByRole("listitem")).toHaveCount(1);
  await expect(button(bar(page), "New story")).toBeVisible();
  await expect(cards(page)).toHaveCount(1);
});

test("[008-AC21] [008-AC23] ring in the post header and profile, muted Stories leave the bar only", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const [ali, vali, me] = await people("author", "plain", "reader");
  await publish(page, vali, [await photo()], { caption: "without" });
  await publish(page, ali, [await photo()], { caption: "with" });
  await addStory(page, ali);
  await addFollow(me, ali);
  await addFollow(me, vali);
  await signIn(page, me.username);
  await page.goto("/?variant=following");
  const card = (name) => cards(page).filter({ hasText: name });
  const ringed = card(ali.username).getByRole("button", { name: /^Story by/ });
  await expect(ring(ringed)).toHaveAttribute("data-ring", "NEW");
  await shot(page, "008-AC21-post-ring");
  await expect(card(vali.username).locator("[data-ring]")).toHaveCount(0);
  await ringed.click();
  await expect(position(page, 1, 1)).toBeVisible();
  await expect
    .poll(() => db.storyView.count({ where: { accountId: me.id } }))
    .toBe(1);
  await page.keyboard.press("Escape");
  await expect(ring(ringed)).toHaveAttribute("data-ring", "SEEN");
  await expect(ringed).toBeFocused();

  const mute = (mutedStories) =>
    page.request.patch(`/api/profiles/${ali.id}/restriction`, {
      data: { mutedStories },
    });
  expect((await mute(true)).ok()).toBe(true);
  await page.reload();
  await expect(bar(page).getByRole("listitem")).toHaveCount(1);
  await expect(ringed).toBeVisible();
  await page.goto(`/${ali.username}`);
  await expect(page.locator("header [data-ring]")).toBeVisible();
  await mute(false);
  await page.goto("/?variant=following");
  await expect(bar(page).getByRole("listitem")).toHaveCount(2);
});
