// Иловаҳои профил ва Saved (019) дар браузер. Сурат: EVIDENCE=<папка>.
import { expect, test } from "@playwright/test";
import { signIn } from "./helpers.js";
import { addAccount, db, publish } from "./people.js";
import { button, photo } from "./posts.js";

const { EVIDENCE } = process.env;
const shot = (page, info, name) =>
  page.screenshot({
    path: EVIDENCE ? `${EVIDENCE}/${name}.png` : info.outputPath(`${name}.png`),
  });
test.use({ viewport: { width: 1280, height: 900 } });
test.afterAll(() => db.$disconnect());

test("[019-AC4] the owner arranges the grid with the arrow keys", async ({
  page,
}, info) => {
  test.setTimeout(90_000);
  const me = await addAccount("arrange");
  for (const caption of ["one", "two", "three"])
    await publish(page, me, [await photo()], { caption });
  await page.goto(`/${me.username}`);
  await button(page, "Arrange grid").click();
  const dialog = page.getByRole("dialog", { name: "Arrange grid" });
  const first = dialog.locator("[data-arrange]").first();
  const id = await first.getAttribute("data-arrange");
  await button(dialog, "Move post 1").press("ArrowRight");
  await expect(dialog.locator("[data-arrange]").nth(1)).toHaveAttribute(
    "data-arrange",
    id,
  );
  await shot(page, info, "019-AC4-arrange-1280");
  await button(dialog, "Save").click();
  await expect(page.getByText("Order saved")).toBeVisible();
});

test("[019-AC9] manual tag approval is switched on in Settings", async ({
  page,
}, info) => {
  const me = await addAccount("tagrules");
  await signIn(page, me.username);
  await page.goto("/settings/privacy");
  await page.getByRole("radio", { name: "People I follow" }).click();
  await page.getByRole("switch", { name: "Approve tags manually" }).click();
  await shot(page, info, "019-AC9-settings-1280");
  await page.reload();
  await expect(
    page.getByRole("switch", { name: "Approve tags manually" }),
  ).toBeChecked();
});

test("[019-AC12] a note is added to a saved post", async ({ page }, info) => {
  test.setTimeout(60_000);
  const me = await addAccount("noted");
  await publish(page, me, [await photo()], { caption: "Lake" });
  const post = await db.post.findFirst({ where: { authorId: me.id } });
  await db.save.create({ data: { accountId: me.id, postId: post.id } });
  await page.goto("/saved/all");
  await button(page, "Note and reminder").click();
  await page.getByLabel("Note", { exact: true }).fill("Go there in May");
  await button(page.getByRole("dialog"), "Save").click();
  await expect(page.getByText("Go there in May")).toBeVisible();
  await page.getByRole("searchbox", { name: "Search saved" }).fill("may");
  await expect(page.getByText("Go there in May")).toBeVisible();
  await shot(page, info, "019-AC12-note-1280");
});
