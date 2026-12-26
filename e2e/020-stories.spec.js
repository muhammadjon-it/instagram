// Иловаҳои Stories (020) дар браузер. Сурат: EVIDENCE=<папка>.
import { expect, test } from "@playwright/test";
import { signIn } from "./helpers.js";
import { addAccount, db } from "./people.js";
import { button, photo } from "./posts.js";

const { EVIDENCE } = process.env;
const shot = (page, info, name) =>
  page.screenshot({
    path: EVIDENCE ? `${EVIDENCE}/${name}.png` : info.outputPath(`${name}.png`),
  });
const dialog = (page) => page.getByRole("dialog");
const compose = async (page, files) => {
  await page.goto("/create/story");
  await dialog(page)
    .locator(files.length > 1 ? "input[data-layout]" : "input[type=file]")
    .first()
    .setInputFiles(files);
};
test.use({ viewport: { width: 1280, height: 900 } });
test.afterAll(() => db.$disconnect());

test("[020-AC8] [020-AC9] text and drawing are added, undone and redone", async ({
  page,
}, info) => {
  const me = await addAccount("draw");
  await signIn(page, me.username);
  await compose(page, [await photo()]);
  await button(page, "Text").click();
  await dialog(page).getByRole("textbox", { name: "Text" }).fill("Салом");
  await button(page, "Handwriting").click();
  await dialog(page).getByRole("button", { name: "Done", exact: true }).click();
  const text = dialog(page).locator("[data-element=TEXT]");
  await expect(text).toContainText("Салом");
  await button(page, "Draw").click();
  const box = await dialog(page).locator("[data-draw-board]").boundingBox();
  await page.mouse.move(box.x + 40, box.y + 200);
  await page.mouse.down();
  await page.mouse.move(box.x + 160, box.y + 300, { steps: 8 });
  await page.mouse.up();
  const lines = dialog(page).locator("[data-element=DRAW] polyline");
  await expect(lines).toHaveCount(1);
  await shot(page, info, "020-AC8-composer-1280");
  await button(page, "Undo").click();
  await expect(lines).toHaveCount(0);
  await expect(text).toBeVisible();
  await button(page, "Redo").click();
  await expect(lines).toHaveCount(1);
});

test("[020-AC10] a layout of four photos becomes one story", async ({
  page,
}, info) => {
  const me = await addAccount("layout");
  await signIn(page, me.username);
  await compose(page, [
    await photo(),
    await photo(),
    await photo(),
    await photo(),
  ]);
  await expect(dialog(page).getByAltText("layout.jpg")).toBeVisible();
  await shot(page, info, "020-AC10-layout-1280");
});
