import { expect, test } from "@playwright/test";
import {
  addAccount,
  button,
  clip,
  current,
  db,
  playing,
  shot,
  signIn,
} from "./reels.js";

test.afterAll(() => db.$disconnect());

// Роҳи пурра дар ду браузер: сохтан → дидан → амалҳо → Remix → таърих → бойгонӣ (аз spec.md).
test("[010-AC4] [010-AC10] [010-AC11] [010-AC19] [010-AC29] [010-AC30] [010-AC36] two people: a reel from creation to a remix and the archive", async ({
  browser,
}) => {
  test.setTimeout(150_000);
  const [author, fan] = [await addAccount("author"), await addAccount("fan")];
  const open = async (account) => {
    const page = await (
      await browser.newContext({ viewport: { width: 1280, height: 900 } })
    ).newPage();
    await signIn(page, account.username);
    await page.goto("/?variant=following");
    return page;
  };
  const [one, two] = [await open(author), await open(fan)];
  const create = async (page, caption) => {
    const box = page.getByRole("dialog").first();
    await box
      .locator("input[type=file][accept*=video]")
      .setInputFiles(await clip(3));
    await box.locator("[data-next]").click();
    await box.locator("[data-next]").click();
    await box.getByRole("textbox").first().fill(caption);
    await box.locator("[data-next]").click();
    await expect(page.getByText("Your reel has been shared")).toBeVisible({
      timeout: 40_000,
    });
    await page.getByRole("link", { name: "Open reel" }).click();
    await expect(page).toHaveURL(/\/reels\/.+/);
    await playing(page);
    return page.url().split("/").at(-1);
  };
  await one.getByRole("button", { name: "Create" }).first().click();
  await one.getByRole("menuitem", { name: "Reel", exact: true }).click();
  const id = await create(one, "Аввалин Reel");

  await two.goto(`/${author.username}`);
  await two.getByRole("tab", { name: "Reels" }).click();
  await two
    .getByRole("tabpanel")
    .getByRole("link", { name: `Open reel by @${author.username}` })
    .click();
  await expect(two).toHaveURL(`/reels/${id}`);
  await playing(two);
  await button(current(two), "Follow").click();
  await button(current(two), "Like").click();
  await button(current(two), "Comments").click();
  const side = two.getByRole("complementary", { name: "Comments" });
  await side.getByRole("textbox", { name: "Add a comment" }).fill("Офарин");
  await button(side, "Post").click();
  await expect(side.getByText("Офарин")).toBeVisible();
  await one.goto("/notifications");
  const news = one.getByRole("main");
  await expect(news.getByText(/liked/).first()).toBeVisible();
  await expect(news).toContainText(fan.username);

  await button(current(two), "Post options").click();
  await two.getByRole("menuitem", { name: "Remix this reel" }).click();
  const remix = await create(two, "Remix-и ман");
  await expect(current(two)).toContainText(`Remix with @${author.username}`);
  await shot(two, "010-path-remix-1280");

  await two.goto("/settings/history");
  await expect(
    two.getByRole("list", { name: "Watch history" }).getByRole("listitem"),
  ).toHaveCount(1);

  await one.goto(`/reels/${id}`);
  await expect(button(current(one), "1 like")).toBeVisible();
  await button(current(one), "Post options").click();
  await one.getByRole("menuitem", { name: "Archive" }).click();
  await expect(
    one.getByText("This reel is archived, only you can see it"),
  ).toBeVisible();
  for (const path of [id, remix]) {
    await two.goto(`/reels/${path}`);
    await expect(
      two.getByRole("heading", { name: "This reel is unavailable" }),
    ).toBeVisible();
  }
  await button(current(one), "Post options").click();
  await one.getByRole("menuitem", { name: "Restore" }).click();
  await expect
    .poll(async () => (await db.post.findUnique({ where: { id } })).state)
    .toBe("PUBLISHED");
  await two.goto(`/reels/${remix}`);
  await playing(two);
  await expect(current(two)).toContainText("Remix-и ман");
});
