import { expect, test } from "@playwright/test";
import { makeImage } from "../server/tests/helpers/env.js";
import { signIn } from "./helpers.js";
import { addAccount, addFollow, db } from "./people.js";

const { EVIDENCE } = process.env;
const shot = (page, info, name) =>
  page.screenshot({
    path: EVIDENCE ? `${EVIDENCE}/${name}.png` : info.outputPath(`${name}.png`),
  });
const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
const dialog = (page) => page.getByRole("dialog").first();
const file = async (name, width = 300, height = 200) => ({
  name,
  mimeType: "image/jpeg",
  buffer: await makeImage(width, height),
});
const thumbs = (page) => page.locator("[data-file]");
const names = (page) =>
  thumbs(page).evaluateAll((all) =>
    all.map((one) => one.getAttribute("aria-label").split(": ")[1]),
  );
const open = async (page, prefix = "maker") => {
  const me = await addAccount(prefix);
  await signIn(page, me.username);
  await page.goto("/create/post");
  await expect(button(page, "Choose files")).toBeVisible();
  return me;
};
const choose = (page, files) =>
  page.locator("input[type=file]").setInputFiles(files);

test.use({ viewport: { width: 1280, height: 900 } });
test.afterAll(() => db.$disconnect());

test("[004-AC1] [004-AC4] [004-AC5] [004-AC6] [004-AC8] [004-AC16] choose, order, crop, publish, and a follower sees it", async ({
  page,
}, info) => {
  const me = await open(page);
  const reader = await addAccount("follower");
  await addFollow(reader, me);
  await choose(page, [
    await file("a.jpg"),
    await file("b.jpg"),
    await file("c.jpg"),
  ]);
  await expect.poll(() => names(page)).toEqual(["a.jpg", "b.jpg", "c.jpg"]);
  await thumbs(page).nth(2).click();
  await button(page, "Move earlier").focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => names(page)).toEqual(["a.jpg", "c.jpg", "b.jpg"]);
  await thumbs(page).nth(0).dragTo(thumbs(page).nth(2));
  await expect.poll(() => names(page)).toEqual(["c.jpg", "b.jpg", "a.jpg"]);
  await button(page, "1:1").click();
  const frame = page.getByRole("group", { name: /^Frame/ });
  const left = () => frame.locator("img").evaluate((img) => img.style.left);
  const before = await left();
  await frame.focus();
  await page.keyboard.press("ArrowRight");
  await expect.poll(left).not.toBe(before);
  await page.getByLabel("Zoom").fill("2");
  await shot(page, info, "004-create-crop-1280");
  await button(page, "Next").click();
  await button(page, "Next").click();
  const caption = page.getByLabel("Caption", { exact: true });
  await caption.fill("a".repeat(2201));
  await expect(button(page, "Publish")).toBeDisabled();
  await caption.fill("👨‍👩‍👧 салом");
  await expect(page.getByText("7/2200")).toBeVisible();
  await button(page, "Publish").click();
  await expect(page.getByText("The post is published")).toBeVisible();
  await shot(page, info, "004-create-published-1280");
  await page.getByRole("link", { name: "Open the post" }).click();
  await expect(page).toHaveURL(/\/p\//);
  await expect(page.getByRole("article")).toContainText("👨‍👩‍👧 салом");
  await expect(page.getByText("1/3")).toBeVisible();
  const post = await db.post.findFirst({
    where: { authorId: me.id },
    include: { media: { orderBy: { position: "asc" } } },
  });
  expect(post.aspect).toBe(1);
  expect(post.media.map((m) => m.cropZoom)).toEqual([1, 1, 2]);
  await signIn(page, reader.username);
  await page.goto("/?variant=following");
  await expect(page.getByRole("article")).toContainText("👨‍👩‍👧 салом");
});

test("[004-AC1] [004-AC2] [004-AC3] dropped files, wrong file and the 21st", async ({
  page,
}) => {
  await open(page);
  const one = await file("ok.jpg", 40, 40);
  const data = await page.evaluateHandle(
    (bytes) => {
      const transfer = new DataTransfer();
      const add = (name, type, body) =>
        transfer.items.add(new File([body], name, { type }));
      add("ok.jpg", "image/jpeg", new Uint8Array(bytes));
      add("doc.pdf", "application/pdf", "x");
      return transfer;
    },
    [...one.buffer],
  );
  await page
    .getByText("Drag photos and videos here")
    .dispatchEvent("drop", { dataTransfer: data });
  await expect(page.getByText(/^doc\.pdf: only JPEG/)).toBeVisible();
  await expect.poll(() => names(page)).toEqual(["ok.jpg"]);
  await choose(
    page,
    Array.from({ length: 20 }, (_, i) => ({ ...one, name: `${i}.jpg` })),
  );
  await expect(page.getByText("A post can have up to 20 files")).toBeVisible();
  await expect(thumbs(page)).toHaveCount(20);
  await button(page, "Remove file").click();
  await expect(thumbs(page)).toHaveCount(19);
});

test("[004-AC7] closing asks first and cancels the upload", async ({
  page,
}) => {
  const me = await open(page);
  await choose(page, [await file("a.jpg")]);
  await expect(thumbs(page)).toHaveCount(1);
  await page.keyboard.press("Escape");
  await button(page, "Cancel").click();
  await expect(thumbs(page)).toHaveCount(1);
  await button(page, "Next").click();
  await button(page, "Next").click();
  await page.route("**/content", () => {});
  await button(page, "Publish").click();
  await expect(page.getByRole("progressbar")).toBeVisible();
  await page.keyboard.press("Escape");
  await button(page, "Discard").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.waitForTimeout(500);
  expect(await db.post.count({ where: { authorId: me.id } })).toBe(0);
});

test("[004-AC9] [004-AC12] [004-AC35] interrupted upload and a lost answer make one post", async ({
  page,
}) => {
  const me = await open(page);
  await choose(page, [await file("a.jpg"), await file("b.jpg")]);
  await expect(thumbs(page)).toHaveCount(2);
  await button(page, "Next").click();
  await button(page, "Next").click();
  await page.getByLabel("Caption", { exact: true }).fill("нигоҳ дор");
  let sent = 0;
  await page.route("**/content", (route) =>
    ++sent === 2 ? route.abort() : route.continue(),
  );
  await button(page, "Publish").click();
  await expect(page.getByText(/The upload was interrupted/)).toBeVisible();
  expect(await db.post.count({ where: { authorId: me.id } })).toBe(0);
  await page.route("**/api/posts", async (route) => {
    await route.fetch();
    await route.abort();
  });
  await button(page, "Try again").click();
  await expect(page.getByText("Couldn't connect")).toBeVisible();
  expect(sent).toBe(3);
  await page.unroute("**/api/posts");
  await button(page, "Back").click();
  const caption = page.getByLabel("Caption", { exact: true });
  await expect(caption).toHaveValue("нигоҳ дор");
  await caption.fill("дигар");
  await button(page, "Publish").click();
  await expect(page.getByText("The post is published")).toBeVisible();
  expect(await db.post.count({ where: { authorId: me.id } })).toBe(1);
});

test("[004-AC36] session ends before publishing: login, no post, the caption stays", async ({
  page,
}) => {
  const me = await open(page);
  await choose(page, [await file("a.jpg")]);
  await button(page, "Next").click();
  await button(page, "Next").click();
  await page.getByLabel("Caption", { exact: true }).fill("матни ман");
  await db.session.deleteMany({ where: { accountId: me.id } });
  await button(page, "Publish").click();
  await expect(page).toHaveURL("/login");
  expect(await db.post.count({ where: { authorId: me.id } })).toBe(0);
  await signIn(page, me.username);
  await page.goto("/create/post");
  await choose(page, [await file("a.jpg")]);
  await button(page, "Next").click();
  await button(page, "Next").click();
  await expect(page.getByLabel("Caption", { exact: true })).toHaveValue(
    "матни ман",
  );
});

test("[004-AC10] [004-AC11] failed post: only the author sees it, Retry and Delete", async ({
  page,
}, info) => {
  const me = await open(page);
  await choose(page, [await file("a.jpg")]);
  await button(page, "Next").click();
  await button(page, "Next").click();
  await button(page, "Publish").click();
  await expect(page.getByText("The post is published")).toBeVisible();
  await page.keyboard.press("Escape");
  const fail = async () => {
    const { id } = await db.post.findFirst({ where: { authorId: me.id } });
    await db.post.update({ where: { id }, data: { state: "FAILED" } });
    await db.media.updateMany({
      where: { postId: id },
      data: { state: "FAILED" },
    });
    await page.reload();
    await expect(
      page.getByText("Your post couldn't be processed"),
    ).toBeVisible();
  };
  await fail();
  await shot(page, info, "004-pending-1280");
  await button(page, "Try again").click();
  await expect(page.getByText("Your post couldn't be processed")).toHaveCount(
    0,
  );
  await expect
    .poll(
      async () =>
        (await db.post.findFirst({ where: { authorId: me.id } })).state,
    )
    .toBe("PUBLISHED");
  await fail();
  await button(page, "Delete").click();
  await button(dialog(page), "Delete").click();
  await expect(page.getByText("Post deleted")).toBeVisible();
  expect(await db.post.count({ where: { authorId: me.id } })).toBe(0);
});

for (const width of [360, 1440])
  test(`[004-AC33] Create, feed and post fit ${width} px in three languages`, async ({
    page,
  }, info) => {
    // Се забон ва ду ҳисоб: дар компютери серкор 20 сония намерасад.
    test.setTimeout(60_000);
    const me = await open(page, "narrow");
    const reader = await addAccount("reader");
    await addFollow(reader, me);
    await page.setViewportSize({ width, height: 800 });
    const fits = async () =>
      expect(
        await page.evaluate(() =>
          [...document.querySelectorAll("button, h1, h2, label, main p")]
            .filter(
              (e) =>
                e.checkVisibility() &&
                !e.closest("nav, .sr-only, .line-clamp-2") &&
                e.scrollWidth > e.clientWidth + 1 &&
                getComputedStyle(e).display !== "inline",
            )
            .map((e) => e.textContent)
            .concat(
              document.documentElement.scrollWidth > innerWidth ? "page" : [],
            ),
        ),
      ).toEqual([]);
    let id;
    for (const language of ["en", "tg", "ru"]) {
      // Саҳифаи кушода дархостҳои сессияи пешинаро дорад: онҳо набояд ба вуруди нав халал расонанд.
      await page.goto("about:blank");
      await signIn(page, me.username);
      await db.profile.updateMany({
        where: { accountId: { in: [me.id, reader.id] } },
        data: { language },
      });
      await page.goto("/create/post");
      const buttons = dialog(page).getByRole("button");
      await expect(buttons.first()).toBeVisible();
      await choose(page, [await file("a.jpg"), await file("b.jpg")]);
      await expect(thumbs(page)).toHaveCount(2);
      await fits();
      await shot(page, info, `004-create-${width}-${language}`);
      const next = page.locator("[data-next]");
      await next.click();
      await expect(page.getByRole("tablist").last()).toBeVisible();
      await fits();
      await next.click();
      await expect(page.locator("textarea")).toBeVisible();
      await fits();
      if (!id) {
        await page.locator("textarea").fill("Матни дароз ".repeat(20));
        await button(page, "Publish").click();
        await expect(page.getByText("The post is published")).toBeVisible();
        ({ id } = await db.post.findFirst({ where: { authorId: me.id } }));
        await page.keyboard.press("Escape");
      }
      await page.goto("about:blank");
      await signIn(page, reader.username);
      for (const [name, url] of [
        ["feed", "/?variant=following"],
        ["post", `/p/${id}`],
      ]) {
        await page.goto(url);
        const card = page.getByRole("article");
        await expect(card).toBeVisible();
        if (width === 360) expect((await card.boundingBox()).width).toBe(width);
        await fits();
        await shot(page, info, `004-${name}-${width}-${language}`);
      }
    }
  });
