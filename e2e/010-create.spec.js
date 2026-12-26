import { expect, test } from "@playwright/test";
import { photo } from "./posts.js";
import {
  addAccount,
  button,
  call,
  clip,
  current,
  db,
  playing,
  publishReel,
  ready,
  shot,
  signIn,
  tone,
  world,
} from "./reels.js";

test.describe.configure({ timeout: 90_000 });
test.use({ viewport: { width: 1280, height: 900 } });
test.afterAll(() => db.$disconnect());

const box = (page) => page.getByRole("dialog").first();
const next = (page) => box(page).locator("[data-next]").click();
const film = (page) => box(page).getByLabel("Select video").first();
const slider = (page, name) => box(page).getByRole("slider", { name });
const press = async (page, target, key, times) => {
  await target.focus();
  for (let i = 0; i < times; i += 1) await page.keyboard.press(key);
};
const start = async (page, account) => {
  const me = account ?? (await addAccount("creator"));
  await signIn(page, me.username);
  await page.goto("/?variant=following");
  await page.getByRole("button", { name: "Create" }).first().click();
  await page.getByRole("menuitem", { name: "Reel", exact: true }).click();
  await expect(box(page)).toBeVisible();
  return me;
};
const last = (author) =>
  db.post.findFirst({
    where: { authorId: author.id, kind: "REEL" },
    orderBy: { createdAt: "desc" },
    include: { topics: true, media: true },
  });

test("[010-AC19] wrong type, a file over the limit and a video over 3 minutes are refused by name", async ({
  page,
}) => {
  await start(page);
  await shot(page, "010-AC19-pick-1280");
  const input = page.locator("input[type=file][accept*=video]");
  await input.setInputFiles({
    name: "note.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("x"),
  });
  await expect(
    page.getByText("note.txt: only MP4, MOV and WebM"),
  ).toBeVisible();
  const long = await clip(181, "64x112");
  await input.setInputFiles({ ...long, name: "long.mp4" });
  await expect(
    page.getByText("long.mp4: a reel can be up to 3 minutes"),
  ).toBeVisible();
  // Ҳаҷми файл: 301 МБ-ро сохтан лозим нест, андозаашро иваз мекунем.
  await page.evaluate(() => {
    const { size } = Object.getOwnPropertyDescriptors(Blob.prototype);
    Object.defineProperty(File.prototype, "size", {
      configurable: true,
      get() {
        return this.name === "big.mp4" ? 301_000_000 : size.get.call(this);
      },
    });
  });
  await input.setInputFiles({ ...(await clip(1)), name: "big.mp4" });
  await expect(
    page.getByText("big.mp4: the size limit is 300 MB"),
  ).toBeVisible();
});

test("[010-AC20] [010-AC21] [010-AC22] [010-AC23] [010-AC25] trim, cover, own audio, topics and choices reach the published reel", async ({
  page,
}) => {
  const me = await start(page);
  const input = page.locator("input[type=file][accept*=video]");
  await input.setInputFiles(await clip(6));
  await expect(page.getByText("Length: 6.0 s")).toBeVisible();
  await press(page, slider(page, "From"), "ArrowRight", 10);
  await press(page, slider(page, "To"), "ArrowLeft", 20);
  await expect(page.getByText("Length: 3.0 s")).toBeVisible();
  // Аз 1 сония камтар намешавад.
  await press(page, slider(page, "To"), "ArrowLeft", 25);
  await expect(page.getByText("Length: 1.0 s")).toBeVisible();
  await press(page, slider(page, "To"), "ArrowRight", 20);
  await press(page, slider(page, "Cover frame"), "ArrowRight", 15);
  await expect(slider(page, "Cover frame")).toHaveAttribute(
    "aria-valuetext",
    "1.5",
  );
  await shot(page, "010-AC20-cut-1280");
  await button(page, "Play result").click();
  const video = box(page).locator("video").last();
  await expect
    .poll(() => video.evaluate((v) => v.currentTime))
    .toBeGreaterThan(1);
  await button(page, "Pause result").click();
  await box(page)
    .locator("input[type=file][accept*=image]:not([multiple])")
    .setInputFiles(await photo(360, 640, "cover.jpg"));
  await expect(page.getByRole("img", { name: "Selected cover" })).toBeVisible();
  await button(page, "From video").click();

  await next(page);
  await page
    .locator("input[type=file][accept*=audio]")
    .setInputFiles(await tone(5, "суруд.wav"));
  await expect(page.getByLabel("Audio name")).toHaveValue("суруд");
  await page.getByLabel("Audio name").fill("Суруди ман");
  await button(page, "Upload audio").click();
  await expect(page.getByRole("radio", { name: /Суруди ман/ })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await press(page, slider(page, "Audio start"), "ArrowRight", 10);
  await press(page, slider(page, "Video volume"), "ArrowLeft", 10);
  await press(page, slider(page, "Added audio volume"), "ArrowLeft", 4);
  await expect(box(page)).toContainText("50%");
  await expect(box(page)).toContainText("80%");
  await shot(page, "010-AC21-sound-1280");

  await next(page);
  const caption = box(page).getByRole("textbox").first();
  await caption.fill("Сафар ба #Хуҷанд");
  const topics = box(page).getByRole("group", { name: "Topics (up to 3)" });
  for (const index of [0, 1, 2])
    await topics.getByRole("button").nth(index).click();
  await expect(topics.getByRole("button").nth(3)).toBeDisabled();
  await box(page).getByRole("switch", { name: "Allow downloads" }).click();
  await box(page).getByLabel("Who can comment").selectOption("NOBODY");
  await shot(page, "010-AC22-details-1280");
  await next(page);
  await expect(page.getByText("Your reel has been shared")).toBeVisible({
    timeout: 30_000,
  });
  await shot(page, "010-AC25-published-1280");
  const reel = await last(me);
  expect(reel).toMatchObject({
    state: "PUBLISHED",
    caption: "Сафар ба #Хуҷанд",
    allowDownload: true,
    allowRemix: true,
    commentsOff: true,
    inFeed: true,
  });
  expect(reel.topics).toHaveLength(3);
  expect(reel.media[0].durationMs).toBeGreaterThan(2700);
  expect(reel.media[0].durationMs).toBeLessThan(3400);
  await page.getByRole("link", { name: "Open reel" }).click();
  await expect(page).toHaveURL(`/reels/${reel.id}`);
  await playing(page);
  await expect(current(page)).toContainText("Суруди ман");

  await page.goto(`/${me.username}`);
  const tiles = page.getByRole("tabpanel").getByRole("listitem");
  await expect(tiles).toHaveCount(1);
  await page.getByRole("tab", { name: "Reels" }).click();
  await expect(tiles).toHaveCount(1);
  await tiles.first().getByRole("link").click();
  await expect(page).toHaveURL(`/reels/${reel.id}`);
});

test("[010-AC24] a draft opens in another browser, is published or deleted there; closing asks", async ({
  page,
  browser,
}) => {
  const me = await start(page);
  const input = page.locator("input[type=file][accept*=video]");
  await input.setInputFiles(await clip(3));
  await expect(page.getByText("Length: 3.0 s")).toBeVisible();
  await press(page, slider(page, "To"), "ArrowLeft", 10);
  await next(page);
  await next(page);
  await box(page).getByRole("textbox").first().fill("нотамом");
  await page.keyboard.press("Escape");
  const ask = page.getByRole("dialog", { name: "Close this reel?" });
  await expect(ask).toBeVisible();
  await shot(page, "010-AC24-close-1280");
  await button(ask, "Save draft").click();
  await expect(page.getByText("Draft saved")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const draft = await last(me);
  expect(draft.state).toBe("DRAFT");

  const other = await (
    await browser.newContext({ viewport: { width: 1280, height: 900 } })
  ).newPage();
  await start(other, me);
  await expect(button(other, "Open draft 1")).toBeVisible();
  await shot(other, "010-AC24-drafts-1280");
  await button(other, "Open draft 1").click();
  await expect(other.getByText("Length: 2.0 s")).toBeVisible();
  await next(other);
  await next(other);
  await expect(box(other).getByRole("textbox").first()).toHaveValue("нотамом");
  await next(other);
  await expect(other.getByText("Your reel has been shared")).toBeVisible({
    timeout: 30_000,
  });
  expect((await last(me)).id).toBe(draft.id);

  await start(other, me);
  await other
    .locator("input[type=file][accept*=video]")
    .setInputFiles(await clip(2));
  await expect(other.getByText("Length: 2.0 s")).toBeVisible();
  await other.keyboard.press("Escape");
  await button(other, "Save draft").click();
  await expect(other.getByText("Draft saved")).toBeVisible();
  await start(other, me);
  await button(other, "Delete draft 1").click();
  await button(
    other.getByRole("dialog", { name: "Delete this draft?" }),
    "Delete",
  ).click();
  await expect(other.getByText("Draft deleted")).toBeVisible();
  await expect
    .poll(() => db.post.count({ where: { authorId: me.id } }))
    .toBe(1);
});

test("[010-AC25] [010-AC26] lost audio returns to its step; an interrupted upload and a failed render keep everything", async ({
  page,
}) => {
  const owner = await addAccount("singer");
  const original = await publishReel(page, owner, { caption: "асл" });
  const me = await start(page);
  await page.keyboard.press("Escape");
  await page.goto(`/audio/${original.reel.audio.id}`);
  await button(page, "Use audio").click();
  await page
    .locator("input[type=file][accept*=video]")
    .setInputFiles(await clip(2));
  await next(page);
  await expect(
    page.getByRole("radio", { name: new RegExp(owner.username) }),
  ).toHaveAttribute("aria-checked", "true");
  await next(page);
  await box(page).getByRole("textbox").first().fill("бо садо");
  await db.account.update({
    where: { id: owner.id },
    data: { visibility: "PRIVATE" },
  });
  await next(page);
  await expect(
    page.getByText("The selected audio is no longer available"),
  ).toBeVisible();
  expect(await last(me)).toBeNull();

  await page.route("**/api/reels", (route) =>
    route.request().method() === "POST" ? route.abort() : route.continue(),
  );
  await next(page);
  await expect(box(page).getByRole("textbox").first()).toHaveValue("бо садо");
  await next(page);
  await expect(button(page, "Try again")).toBeVisible();
  await page.unroute("**/api/reels");
  await button(page, "Try again").click();
  await expect(page.getByText("Your reel has been shared")).toBeVisible({
    timeout: 30_000,
  });
  const reel = await last(me);
  await page.getByRole("link", { name: "Open reel" }).click();
  await expect(page).toHaveURL(`/reels/${reel.id}`);

  // Коркард ноком шуд: Retry бе боргузории нав.
  await db.post.update({ where: { id: reel.id }, data: { state: "FAILED" } });
  await db.media.updateMany({
    where: { postId: reel.id },
    data: { state: "FAILED", failureCode: "MEDIA_PROCESSING_FAILED" },
  });
  await page.reload();
  await expect(
    page.getByText("Your reel could not be processed"),
  ).toBeVisible();
  await shot(page, "010-AC26-failed-1280");
  await button(current(page), "Try again").click();
  await ready(page, reel.id);
  await playing(page);
});

test("[010-AC29] a remix puts the original and the new video side by side with the author's name", async ({
  browser,
}) => {
  const { author, reader, reels, page } = await world(browser, 1);
  await page.goto(`/reels/${reels[0].id}`);
  await button(current(page), "Post options").click();
  await page.getByRole("menuitem", { name: "Remix this reel" }).click();
  await expect(
    box(page).getByText(`Remix with @${author.username}`),
  ).toBeVisible();
  await page
    .locator("input[type=file][accept*=video]")
    .setInputFiles(await clip(2));
  const videos = box(page).locator("video");
  await expect(videos).toHaveCount(2);
  // Равзана дар 0,2 сония васеъ мешавад.
  await expect
    .poll(async () => {
      const [left, right] = [
        await videos.first().boundingBox(),
        await videos.last().boundingBox(),
      ];
      return Math.abs(left.x + left.width - right.x);
    })
    .toBeLessThan(1);
  await shot(page, "010-AC29-remix-1280");
  await next(page);
  await next(page);
  await expect(
    box(page).getByRole("switch", { name: "Allow remixes" }),
  ).toHaveCount(0);
  await next(page);
  await expect(page.getByText("Your reel has been shared")).toBeVisible({
    timeout: 40_000,
  });
  await page.getByRole("link", { name: "Open reel" }).click();
  await playing(page);
  await expect(current(page)).toContainText(`Remix with @${author.username}`);
  await shot(page, "010-AC29-result-1280");
  const reel = await last(reader);
  expect(reel.remixOfId).toBe(reels[0].id);
  await call(page, "get", `/reels/${reel.id}`);
  await current(page)
    .getByRole("link", { name: `Remix with @${author.username}` })
    .click();
  await expect(page).toHaveURL(`/reels/${reels[0].id}`);
});
