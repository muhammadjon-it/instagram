import { expect, test } from "@playwright/test";
import { signIn } from "./helpers.js";
import { addAccount, db, publish } from "./people.js";
import { button, cards, photo } from "./posts.js";

test.use({ viewport: { width: 1280, height: 900 } });
test.afterAll(() => db.$disconnect());

// Матни дароз: Enter сатри нав, Ctrl+Enter мефиристад.
const type = async (field) => {
  await field.fill("як");
  await field.press("Enter");
  await field.pressSequentially("ду");
  await expect(field).toHaveValue("як\nду");
  await field.press("Control+Enter");
};

test("[003-AC2] [005-AC36] Ctrl+Enter saves the bio and sends a problem report", async ({
  page,
}) => {
  const me = await addAccount("typist");
  await signIn(page, me.username);
  await page.goto(`/${me.username}`);
  await page.getByRole("button", { name: "Edit profile" }).click();
  await type(page.getByRole("textbox", { name: "Bio" }));
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const { bio } = await db.profile.findUnique({ where: { accountId: me.id } });
  expect(bio).toBe("як\nду");

  await page.locator("nav [aria-haspopup=menu]:visible").last().click();
  await page.getByRole("menuitem", { name: "Report a problem" }).click();
  await type(page.getByRole("dialog").getByRole("textbox"));
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const { text } = await db.problemReport.findFirst({
    where: { accountId: me.id },
  });
  expect(text).toBe("як\nду");
});

test("[004-AC13] Ctrl+Enter saves an edited caption", async ({ page }) => {
  const me = await addAccount("captioner");
  const id = await publish(page, me, [await photo()], { caption: "аввал" });
  await page.goto(`/p/${id}`);
  await button(cards(page).first(), "Post options").click();
  await page.getByRole("menuitem", { name: "Edit", exact: true }).click();
  await type(page.getByRole("dialog").getByRole("textbox"));
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect((await db.post.findUnique({ where: { id } })).caption).toBe("як\nду");
});
