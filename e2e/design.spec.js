// Намуди мисли Instagram: модали пост, менюи «•••», тӯри профил, қадамҳои Create.
import { expect, test } from "@playwright/test";
import { signIn } from "./helpers.js";
import { addAccount, addFollow, db, publish } from "./people.js";
import { button, photo, video } from "./posts.js";

const { EVIDENCE } = process.env;
const shot = (page, info, name) =>
  page.screenshot({
    path: EVIDENCE ? `${EVIDENCE}/${name}.png` : info.outputPath(`${name}.png`),
  });
const size = async (target) => {
  const { width, height } = await target.boundingBox();
  return [Math.round(width), Math.round(height)];
};
const tiles = (page) => page.getByRole("tabpanel").getByRole("listitem");
const modal = (page, me) =>
  page.getByRole("dialog", { name: `Post by @${me.username}` });
const menu = (page) => page.getByRole("dialog", { name: "Post options" });
const item = (page, name) => page.getByRole("menuitem", { name, exact: true });

// Ҳар тест якчанд постро воқеан коркард мекунад.
test.setTimeout(60_000);
test.use({ viewport: { width: 1440, height: 900 } });
test.afterAll(() => db.$disconnect());

test("[design] profile grid: three columns, five equal tabs, counts under the mouse", async ({
  page,
}, info) => {
  const me = await addAccount("look");
  const first = await publish(page, me, [await photo(600, 800)], {});
  await publish(page, me, [await video()], {});
  await publish(page, me, [await photo(800, 600)], { caption: "навтарин" });
  await db.like.create({ data: { postId: first, accountId: me.id } });
  await db.comment.create({
    data: { postId: first, authorId: me.id, body: "салом" },
  });
  await page.goto(`/${me.username}`);
  await expect(tiles(page)).toHaveCount(3);
  const [width, height] = await size(tiles(page).first());
  expect(width).toBe(310);
  expect(height / width).toBeCloseTo(4 / 3, 1);
  const tabs = await page
    .getByRole("tab")
    .evaluateAll((all) => all.map((tab) => Math.round(tab.offsetWidth)));
  expect(tabs).toEqual([187, 187, 187, 187, 187]);
  await expect(
    tiles(page).nth(1).getByRole("img", { name: "Video" }),
  ).toBeVisible();
  await tiles(page).nth(2).hover();
  await expect(tiles(page).nth(2)).toContainText("1 like");
  await expect(tiles(page).nth(2)).toContainText("View all comments (1)");
  await page.waitForTimeout(200);
  await shot(page, info, "design-profile-1440");
});

test("[design] post dialog: 500px panel, arrows, comment, like and save, Esc closes only the top", async ({
  page,
}, info) => {
  const me = await addAccount("modal");
  await publish(page, me, [await photo(800, 1000)], { caption: "якум" });
  const last = await publish(page, me, [await photo(), await photo()], {
    caption: "дуюм",
  });
  await page.goto(`/${me.username}`);
  await tiles(page).first().getByRole("button").click();
  const post = modal(page, me);
  await expect(post.getByText("No comments yet")).toBeVisible();
  const panel = post.locator("textarea").locator("xpath=ancestor::div[3]");
  expect((await panel.boundingBox()).width).toBe(500);
  expect(
    await post.evaluate((e) => getComputedStyle(e).borderTopLeftRadius),
  ).toBe("24px");
  // ✕ берун аз модал.
  const box = await post.boundingBox();
  const close = await button(post, "Close").boundingBox();
  expect(close.x).toBeGreaterThan(box.x + box.width);
  await page.waitForTimeout(300);
  await shot(page, info, "design-post-1440");

  await button(post, "Emoji").click();
  await button(page, "🔥").click();
  await page.keyboard.press("Escape");
  await expect(post).toBeVisible();
  await post.locator("textarea").pressSequentially(" зебо");
  await button(post, "Post").click();
  await expect(post.getByRole("listitem")).toContainText("🔥 зебо");
  await button(post, "Like").click();
  await expect(button(post, "1 like")).toBeVisible();
  await button(post, "Save").click();
  await expect
    .poll(() => db.save.count({ where: { accountId: me.id } }))
    .toBe(1);

  await expect(button(post, "Previous post")).toHaveCount(0);
  await button(post, "Next post").click();
  await expect(post.getByText("якум")).toBeVisible();
  await expect(button(post, "Next post")).toHaveCount(0);
  await page.keyboard.press("ArrowLeft");
  await expect(post.getByText("дуюм")).toBeVisible();

  await button(post, "Post options").click();
  await expect(page.getByRole("menuitem").first()).toHaveText("Delete");
  const [width] = await size(menu(page));
  expect(width).toBe(560);
  expect((await size(item(page, "Edit")))[1]).toBeGreaterThanOrEqual(48);
  await shot(page, info, "design-menu-1440");
  await page.keyboard.press("Escape");
  await expect(menu(page)).toHaveCount(0);
  await expect(post).toBeVisible();
  await button(post, "Post options").click();
  // Меню кликро баъди пурра кушода шудан мешунавад.
  await expect(page.getByRole("menuitem").first()).toBeFocused();
  // Radix кликро чанд миллисония баъд аз ин мешунавад (setTimeout), одам аз ин тезтар нест.
  await page.waitForTimeout(100);
  // Клик ба фони меню модали постро намепӯшад.
  await page.mouse.click(20, 450);
  await expect(menu(page)).toHaveCount(0);
  await expect(post).toBeVisible();

  await button(post, "Post options").click();
  await item(page, "Edit").click();
  const edit = page.getByRole("dialog", { name: "Edit caption" });
  await edit.locator("textarea").fill("иваз шуд");
  await button(edit, "Save").click();
  await expect(post.getByText("иваз шуд")).toBeVisible();

  await button(post, "Post options").click();
  await item(page, "Delete").click();
  const ask = page.getByRole("dialog", { name: "Delete the post?" });
  await button(ask, "Cancel").click();
  expect(await db.post.count({ where: { id: last } })).toBe(1);
  await button(post, "Post options").click();
  await item(page, "Delete").click();
  await button(ask, "Delete").click();
  await expect(page.getByText("Post deleted")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(tiles(page)).toHaveCount(1);

  await tiles(page).first().getByRole("button").click();
  await page.mouse.click(5, 450);
  await expect(post).toHaveCount(0);
});

test("[design] like and save return to the old state when the server fails, strangers have no Edit or Delete", async ({
  page,
}) => {
  const [me, reader] = [await addAccount("own"), await addAccount("guest")];
  await publish(page, me, [await photo()], {});
  await addFollow(reader, me);
  await signIn(page, reader.username);
  await page.goto(`/${me.username}`);
  await tiles(page).first().getByRole("button").click();
  const post = modal(page, me);
  for (const [name, path] of [
    ["Like", "**/api/likes"],
    ["Save", "**/api/saves"],
  ]) {
    await page.route(path, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 400));
      await route.fulfill({ status: 500, json: {} });
    });
    await button(post, name).click();
    await expect(button(post, name)).toHaveAttribute("aria-pressed", "true");
    await expect(button(post, name)).toHaveAttribute("aria-pressed", "false");
  }
  await button(post, "Post options").click();
  await expect(item(page, "Report")).toBeVisible();
  await expect(item(page, "Edit")).toHaveCount(0);
  await expect(item(page, "Delete")).toHaveCount(0);
});

test("[design] create: 366 and 706px, the filter reaches the published file, the profile is new without reload", async ({
  page,
}, info) => {
  const me = await addAccount("steps");
  await signIn(page, me.username);
  await page.goto(`/${me.username}`);
  await expect(
    page.getByRole("heading", { name: "No posts yet" }),
  ).toBeVisible();
  await page
    .getByRole("navigation", { name: "Main menu" })
    .getByRole("button", { name: "Create" })
    .click();
  await page.getByRole("menuitem", { name: "Post", exact: true }).click();
  const dialog = page.getByRole("dialog");
  const width = async () => (await size(dialog))[0];
  await expect.poll(width).toBe(366);
  await shot(page, info, "design-create-choose");
  await dialog
    .locator("input[type=file]")
    .setInputFiles([await photo(800, 800)]);
  await expect(page.locator("[data-file]")).toHaveCount(1);
  await shot(page, info, "design-create-crop");
  await button(page, "Next").click();
  await expect.poll(width).toBe(706);
  await button(page, "Moon").click();
  await page.waitForTimeout(250);
  await shot(page, info, "design-create-filter");
  await page.getByRole("tab", { name: "Adjustments" }).click();
  await page.getByLabel("Brightness").fill("20");
  await button(page, "Next").click();
  await page.getByLabel("Caption", { exact: true }).fill("бо филтр");
  await shot(page, info, "design-create-caption");
  await button(page, "Publish").click();
  await expect(page.getByText("The post is published")).toBeVisible();
  await expect.poll(width).toBe(366);
  await shot(page, info, "design-create-done");
  await page.keyboard.press("Escape");
  await expect(tiles(page)).toHaveCount(1);
  // Moon сиёҳу сафед аст: дар файли сервер се канал баробаранд.
  const grey = await tiles(page)
    .locator("img")
    .first()
    .evaluate(async (img) => {
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 20;
      const context = canvas.getContext("2d");
      context.drawImage(img, 0, 0, 20, 20);
      const { data } = context.getImageData(0, 0, 20, 20);
      let spread = 0;
      for (let i = 0; i < data.length; i += 4)
        spread = Math.max(
          spread,
          Math.abs(data[i] - data[i + 1]),
          Math.abs(data[i + 1] - data[i + 2]),
        );
      return spread;
    });
  expect(grey).toBeLessThan(8);
});
