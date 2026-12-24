import { expect, test } from "@playwright/test";
import { signIn } from "./helpers.js";
import messages from "../client/src/features/posts/messages.ts";
import { addAccount, addFollow, db, publish } from "./people.js";
import { button, photo } from "./posts.js";

const { EVIDENCE } = process.env;
test.afterAll(() => db.$disconnect());

const setup = async (page) => {
  const author = await addAccount("wide");
  const postId = await publish(page, author, [await photo()], {
    caption: "аввал",
  });
  const reader = await addAccount("reader");
  await addFollow(reader, author);
  await db.comment.create({
    data: { postId, authorId: author.id, body: "якум" },
  });
  await signIn(page, reader.username);
  return { author, reader, postId };
};
const dialog = (page) => page.getByRole("dialog");
const pressed = (page, name, value) =>
  expect(button(page, name)).toHaveAttribute("aria-pressed", value);

for (const width of [360, 1440])
  test(`[006-AC45] comments, menus, Saved and Archive fit ${width} px in three languages`, async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const { author, reader, postId } = await setup(page);
    await page.setViewportSize({ width, height: 800 });
    await db.save.create({ data: { postId, accountId: reader.id } });
    await db.collection.create({
      data: { accountId: reader.id, name: "Сафари тобистона".repeat(3) },
    });
    await db.post.create({
      data: { authorId: reader.id, state: "ARCHIVED", aspect: 1 },
    });
    // Матни бо «…» кӯтоҳшуда танҳо номи худи корбар аст (truncate).
    const fits = async (name) => {
      expect(
        await page.evaluate(() =>
          [
            ...document.querySelectorAll(
              "button, h1, h2, label, main p, [role=dialog] p, [role=menuitem]",
            ),
          ]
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
      ).toEqual([]);
      if (EVIDENCE)
        await page.screenshot({ path: `${EVIDENCE}/006-${name}-${width}.png` });
    };
    for (const language of ["en", "tg", "ru"]) {
      await db.profile.updateMany({
        where: { accountId: { in: [author.id, reader.id] } },
        data: { language },
      });
      await signIn(page, reader.username);
      await page.goto(`/p/${postId}`);
      await expect(page.getByRole("article")).toBeVisible();
      await fits(`post-${language}`);
      await button(page, messages[language].options).click();
      await expect(page.getByRole("menuitem").first()).toBeVisible();
      await fits(`menu-${language}`);
      await page.getByRole("menuitem").first().click();
      await expect(dialog(page)).toBeVisible();
      await fits(`report-${language}`);
      await page.keyboard.press("Escape");
      await page.goto("/saved");
      await expect(page.locator(`a[href="/p/${postId}"]`)).toBeVisible();
      await fits(`saved-${language}`);
      await page.goto("/archive");
      await expect(page.locator('main a[href^="/p/"]')).toBeVisible();
      await fits(`archive-${language}`);
      await signIn(page, author.username);
      await page.goto(`/p/${postId}`);
      await button(page, messages[language].options).click();
      await expect(page.getByRole("menuitem").first()).toBeVisible();
      await fits(`own-menu-${language}`);
    }
  });

test("[006-AC46] everything works by keyboard, focus comes back, states are said", async ({
  page,
}) => {
  const { postId } = await setup(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`/p/${postId}`);
  await expect(button(page, "Like")).toBeVisible();
  const press = async (name, scope = page) => {
    const target = button(scope, name);
    for (let i = 0; i < 40; i += 1) {
      if (await target.evaluate((e) => e === document.activeElement)) break;
      await page.keyboard.press("Tab");
    }
    await expect(target).toBeFocused();
    expect(
      await target.evaluate((e) => getComputedStyle(e).outlineStyle),
    ).not.toBe("none");
    await page.keyboard.press("Enter");
  };
  await press("Like");
  await pressed(page, "Like", "true");
  await press("Save");
  await pressed(page, "Save", "true");
  await press("Collections");
  await expect(dialog(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(button(page, "Collections")).toBeFocused();
  await press("Repost");
  await press("Repost", dialog(page));
  await expect(dialog(page)).toHaveCount(0);
  await pressed(page, "Repost", "true");
  await expect(button(page, "Repost")).toBeFocused();
  await press("Post options");
  await expect(page.getByRole("menuitem").first()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(button(page, "Post options")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem").first()).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(dialog(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(button(page, "Post options")).toBeFocused();
  expect(
    await page
      .locator("button:visible, a:visible, input:visible, textarea:visible")
      .evaluateAll((all) =>
        all
          .filter(
            (e) =>
              !e.closest("[aria-hidden=true]") &&
              !(
                e.getAttribute("aria-label") ||
                e.labels?.length ||
                e.textContent.trim() ||
                e.querySelector("img[alt]:not([alt=''])")
              ),
          )
          .map((e) => e.outerHTML.slice(0, 120)),
      ),
  ).toEqual([]);
});

test("[006-AC4] offline: every action explains itself and changes nothing", async ({
  page,
  context,
}) => {
  const { reader, postId } = await setup(page);
  await page.goto(`/p/${postId}`);
  await expect(button(page, "Like")).toBeVisible();
  await context.setOffline(true);
  const said = page.locator("[role=status] > p", { hasText: "Couldn't" });
  for (const name of ["Like", "Save"]) {
    await button(page, name).click();
    await expect(said.first()).toBeVisible();
    await pressed(page, name, "false");
  }
  await button(page, "Repost").click();
  await dialog(page).getByLabel("Note (optional)").fill("ёддошт");
  await button(dialog(page), "Repost").click();
  await expect(dialog(page).getByText("Couldn't")).toBeVisible();
  await expect(dialog(page).getByLabel("Note (optional)")).toHaveValue(
    "ёддошт",
  );
  await page.keyboard.press("Escape");
  await button(page, "Post options").click();
  await page.getByRole("menuitem", { name: "Hide", exact: true }).click();
  await expect(said.first()).toBeVisible();
  await context.setOffline(false);
  const where = { accountId: reader.id };
  expect(await db.like.count({ where })).toBe(0);
  expect(await db.save.count({ where })).toBe(0);
  expect(await db.repost.count({ where })).toBe(0);
  expect(await db.hiddenPost.count({ where })).toBe(0);
});
