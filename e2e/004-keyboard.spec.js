import { expect, test } from "@playwright/test";
import { makeImage } from "../server/tests/helpers/env.js";
import { signIn } from "./helpers.js";
import { addAccount, db } from "./people.js";

test.afterAll(() => db.$disconnect());

test("[004-AC34] a post is created and read by keyboard, every control has a name", async ({
  page,
}) => {
  const me = await addAccount("keys");
  await signIn(page, me.username);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/create/post");
  const press = async (name, key = "Enter") => {
    const target = page.getByRole("button", { name, exact: true });
    for (let i = 0; i < 40; i += 1) {
      if (await target.evaluate((e) => e === document.activeElement)) break;
      await page.keyboard.press("Tab");
    }
    await expect(target).toBeFocused();
    expect(
      await target.evaluate((e) => getComputedStyle(e).outlineStyle),
    ).not.toBe("none");
    await page.keyboard.press(key);
  };
  const unnamed = () =>
    page
      .locator("button:visible, a:visible, input:visible, img:visible")
      .evaluateAll((all) =>
        all
          .filter(
            (e) =>
              !e.closest("[aria-hidden=true], button img") &&
              !(
                e.getAttribute("aria-label") ||
                e.alt ||
                e.labels?.length ||
                e.textContent.trim()
              ),
          )
          .map((e) => e.outerHTML.slice(0, 120)),
      );
  const chooser = page.waitForEvent("filechooser");
  await expect(
    page.getByRole("button", { name: "Choose files" }),
  ).toBeVisible();
  await press("Choose files");
  const buffer = await makeImage(200, 200);
  await (
    await chooser
  ).setFiles(
    ["a.jpg", "b.jpg"].map((name) => ({
      name,
      mimeType: "image/jpeg",
      buffer,
    })),
  );
  await expect(page.locator("[data-file]")).toHaveCount(2);
  expect(await unnamed()).toEqual([]);
  await press("Move later");
  await press("Next");
  await expect(page.getByRole("tab", { name: "Filters" })).toBeVisible();
  await press("Next");
  await expect(page.getByLabel("Caption", { exact: true })).toBeVisible();
  await press("Publish");
  const link = page.getByRole("link", { name: "Open the post" });
  await expect(link).toBeVisible();
  await link.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/p\//);
  await expect(page.getByRole("article")).toBeVisible();
  expect(await unnamed()).toEqual([]);
  await press("Next");
  await expect(page.getByText("2/2")).toBeVisible();
  await press("Post options");
  await expect(page.getByRole("menuitem", { name: "Edit" })).toBeVisible();
});
