import { expect, test } from "@playwright/test";
import { signIn } from "./helpers.js";
import { addAccount, addFollow, db } from "./people.js";
import { button, photo, video } from "./posts.js";

const { EVIDENCE } = process.env;
const shot = (page, info, name) =>
  page.screenshot({
    path: EVIDENCE ? `${EVIDENCE}/${name}.png` : info.outputPath(`${name}.png`),
  });
const choose = (page, files) =>
  page.locator("input[type=file]").first().setInputFiles(files);
const open = async (page, prefix) => {
  const me = await addAccount(prefix);
  await signIn(page, me.username);
  await page.goto("/create/post");
  await expect(button(page, "Choose files")).toBeVisible();
  return me;
};
const toCaption = async (page) => {
  await button(page, "Next").click();
  await button(page, "Next").click();
  await expect(page.getByLabel("Caption", { exact: true })).toBeVisible();
};
const publishNow = async (page) => {
  await button(page, "Publish").click();
  await expect(page.getByText("The post is published")).toBeVisible();
  await page.getByRole("link", { name: "Open the post" }).click();
  await expect(page).toHaveURL(/\/p\//);
  return page.url().split("/p/")[1];
};

let track;
test.use({ viewport: { width: 1280, height: 900 } });
test.beforeAll(async () => {
  track = await db.audio.upsert({
    where: { id: "library_e2e" },
    update: {},
    create: {
      id: "library_e2e",
      kind: "LIBRARY",
      title: "Test rain",
      file: "rain.m4a",
      durationMs: 60_000,
    },
  });
});
test.afterAll(() => db.$disconnect());

test("[017-AC5] [017-AC6] [017-AC7] [017-AC8] [017-AC9] [017-AC11] [017-AC12] [017-AC13] [017-AC18] a post with place, tag, topic and music", async ({
  page,
}, info) => {
  test.setTimeout(90_000);
  const friend = await addAccount("tagged");
  const me = await open(page, "extras");
  await db.account.update({
    where: { id: me.id },
    data: { verifiedAt: new Date() },
  });
  const place = `Park ${me.username}`;
  await choose(page, [await photo()]);
  await toCaption(page);
  await button(page, "Food").click();
  await page.getByLabel("Location", { exact: true }).fill(place);
  await page.getByRole("button", { name: "Tag people" }).click();
  await page.getByLabel("Tag position on the photo").click();
  await page.getByLabel("Search accounts").fill(friend.username);
  await page
    .getByRole("button", { name: friend.username, exact: false })
    .last()
    .click();
  await button(page, "Done").click();
  await button(page, "Add music").click();
  await page.getByRole("button", { name: "Choose Test rain" }).click();
  await page.getByRole("slider", { name: /Start at second/ }).fill("5");
  await shot(page, info, "017-create-details");
  const id = await publishNow(page);

  const post = page.getByRole("article");
  await expect(post.getByRole("link", { name: place })).toBeVisible();
  await expect(post.getByRole("link", { name: "Test rain" })).toBeVisible();
  await expect(
    post.getByRole("button", { name: "Play Test rain" }),
  ).toBeVisible();
  await expect(post.getByLabel("Verified account")).toBeVisible();
  await post.getByRole("button", { name: "Show tags" }).click();
  await expect(post.getByRole("link", { name: friend.username })).toBeVisible();
  await shot(page, info, "017-post-header");
  const saved = await db.post.findUnique({
    where: { id },
    include: { topics: true, people: true },
  });
  expect(saved.topics.map((one) => one.topic)).toEqual(["FOOD"]);
  expect(saved.people[0].accountId).toBe(friend.id);
  expect(saved.audioStartMs).toBe(5000);

  await post.getByRole("link", { name: "Test rain" }).click();
  await expect(page).toHaveURL(`/audio/${track.id}`);
  await page.goto(`/places/${encodeURIComponent(place)}`);
  await expect(page.getByRole("heading", { name: place })).toBeVisible();
  await expect(button(page, "Open post 1")).toBeVisible();
  await page.goto(`/${friend.username}`);
  await page.getByRole("tab", { name: "Tagged" }).click();
  await expect(button(page, "Open post 1")).toBeVisible();
  await shot(page, info, "017-tagged-tab");
});

test("[017-AC2] [017-AC3] a draft is saved, reopened after a reload and published", async ({
  page,
}, info) => {
  test.setTimeout(60_000);
  const me = await open(page, "drafter");
  await choose(page, [await photo()]);
  await toCaption(page);
  await page.getByLabel("Caption", { exact: true }).fill("Half done");
  await page.getByLabel("Location", { exact: true }).fill("Dushanbe");
  await page.keyboard.press("Escape");
  await button(page, "Save draft").click();
  await expect(page.getByText("Draft saved")).toBeVisible();
  await page.goto("/create/post");
  await shot(page, info, "017-drafts");
  await page.getByRole("button", { name: "Open draft 1" }).click();
  await toCaption(page);
  await expect(page.getByLabel("Caption", { exact: true })).toHaveValue(
    "Half done",
  );
  await expect(page.getByLabel("Location", { exact: true })).toHaveValue(
    "Dushanbe",
  );
  await publishNow(page);
  await expect
    .poll(() => db.draft.count({ where: { accountId: me.id } }))
    .toBe(0);
});

test("[017-AC1] the cover of a video is chosen before publishing", async ({
  page,
}, info) => {
  test.setTimeout(90_000);
  const me = await open(page, "covers");
  await choose(page, [await video()]);
  await toCaption(page);
  await expect(page.getByRole("region", { name: "Video cover" })).toBeVisible();
  await page
    .getByRole("region", { name: "Video cover" })
    .locator("input[type=file]")
    .setInputFiles(await photo(200, 200, "cover.jpg"));
  await shot(page, info, "017-cover");
  await publishNow(page);
  const media = await db.media.findFirst({
    where: { post: { authorId: me.id } },
  });
  expect(media.coverImageId).toBeTruthy();
  expect(media.posterKey).toBeTruthy();
});

test("[017-AC16] [017-AC17] translation is asked only on the button", async ({
  page,
}, info) => {
  const author = await addAccount("writer");
  const reader = await addAccount("reader");
  await addFollow(reader, author);
  const post = await db.post.create({
    data: {
      authorId: author.id,
      caption: "Салом ба ҳама",
      state: "PUBLISHED",
      publishedAt: new Date(),
    },
  });
  await db.media.create({
    data: {
      ownerId: author.id,
      postId: post.id,
      position: 0,
      kind: "post-image",
      mimeType: "image/webp",
      byteSize: 1,
      state: "PUBLISHED",
    },
  });
  await signIn(page, reader.username);
  await page.goto(`/p/${post.id}`);
  await button(page, "See translation").click();
  await expect(
    page.getByText("Translation is not available now"),
  ).toBeVisible();
  await expect(page.getByText("Салом ба ҳама")).toBeVisible();
  await page.route("**/translation", (route) =>
    route.fulfill({ json: { text: "Hello everyone" } }),
  );
  await button(page, "See translation").click();
  await expect(page.getByText("Hello everyone")).toBeVisible();
  await shot(page, info, "017-translation");
  await button(page, "See original").click();
  await expect(page.getByText("Hello everyone")).toBeHidden();
});

test("[017-AC14] [017-AC11] a Story with a sticker and music, seen in the same place", async ({
  page,
}, info) => {
  test.setTimeout(90_000);
  const me = await addAccount("sticky");
  await signIn(page, me.username);
  await page.goto("/create/story");
  await choose(page, [await photo(360, 640)]);
  await button(page, "Add heart sticker").click();
  await page.getByLabel("Sticker size").fill("2");
  await button(page, "Add music").click();
  await page.getByRole("button", { name: "Choose Test rain" }).click();
  await shot(page, info, "017-story-compose");
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect
    .poll(
      () =>
        db.story.count({
          where: { authorId: me.id, state: "PUBLISHED" },
        }),
      { timeout: 20_000 },
    )
    .toBe(1);
  const story = await db.story.findFirst({
    where: { authorId: me.id },
    include: { elements: true },
  });
  expect(story.audioId).toBe(track.id);
  expect(story.elements[0].data).toEqual({ sticker: "heart", scale: 2 });
  await page.goto(`/stories/${me.username}/${story.id}`);
  await expect(page.getByRole("img", { name: "heart" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Test rain" })).toBeVisible();
  await shot(page, info, "017-story-view");
});

test("[017-AC2] [017-AC3] a Story draft keeps the file and the sticker", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const me = await addAccount("storydraft");
  await signIn(page, me.username);
  await page.goto("/create/story");
  await choose(page, [await photo(360, 640)]);
  await button(page, "Add star sticker").click();
  await page.keyboard.press("Escape");
  await button(page, "Save draft").click();
  await expect(page.getByText("Draft saved")).toBeVisible();
  await page.goto("/create/story");
  await button(page, "Open draft 1").click();
  await expect(page.getByLabel("Sticker size")).toBeVisible();
  await expect
    .poll(() => db.draft.count({ where: { accountId: me.id } }))
    .toBe(1);
});
