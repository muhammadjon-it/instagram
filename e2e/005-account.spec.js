import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { PASSWORD, signIn } from "./helpers.js";
import { addAccount, db } from "./people.js";
import { button, field, inside, logIn, shot } from "./security.js";

test.use({ viewport: { width: 1280, height: 900 } });
test.afterAll(() => db.$disconnect());

const state = async ({ id }) =>
  (await db.account.findUnique({ where: { id } })).state;

test("[005-AC31] the ZIP archive downloads after the password", async ({
  page,
}, info) => {
  const me = await addAccount("archive");
  await signIn(page, me.username);
  await page.goto("/settings/data");
  await field(page, "Current password").fill(PASSWORD);
  await button(page, "Prepare the archive").click();
  await expect(page.getByText("The archive is ready.")).toBeVisible();
  await shot(page, info, "data-1280");
  const file = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download ZIP" }).click();
  const download = await file;
  expect(download.suggestedFilename()).toMatch(/\.zip$/);
  const bytes = await readFile(await download.path());
  expect(bytes.subarray(0, 4).toString("latin1")).toBe("PK\x03\x04");
  expect(bytes.includes(me.username)).toBe(true);
});

test("[005-AC41] deactivate and come back with a login", async ({
  page,
}, info) => {
  const me = await addAccount("pause");
  await signIn(page, me.username);
  await page.goto("/settings/account");
  await shot(page, info, "account-1280");
  await button(page, "Deactivate account").click();
  await button(page, "Cancel").click();
  await button(page, "Deactivate account").click();
  await field(page, "Current password").fill(PASSWORD);
  await button(page, "Deactivate account").click();
  await expect(page).toHaveURL("/login");
  await expect(page.getByText("The account is turned off.")).toBeVisible();
  expect(await state(me)).toBe("DEACTIVATED");
  await logIn(page, me.username);
  await inside(page, me);
  expect(await state(me)).toBe("ACTIVE");
});

test("[005-AC43] deletion needs the password and a second yes with the date", async ({
  page,
}, info) => {
  const me = await addAccount("goodbye");
  await signIn(page, me.username);
  await page.goto("/settings/account");
  const ask = async () => {
    await button(page, "Delete account").click();
    await field(page, "Current password").fill(PASSWORD);
    await button(page, "Continue").click();
  };
  const date = new Intl.DateTimeFormat("en-US", { dateStyle: "long" }).format(
    new Date(Date.now() + 30 * 86_400_000),
  );
  const dialog = page.getByRole("dialog", { name: "Delete your account?" });
  await ask();
  await expect(dialog).toContainText(date);
  await shot(page, info, "delete-1280");
  await button(dialog, "Cancel").click();
  expect(await state(me)).toBe("ACTIVE");
  await ask();
  await button(dialog, "Delete account").click();
  await expect(page).toHaveURL("/login");
  await expect(page.getByRole("main").getByRole("status")).toContainText(date);
  expect(await state(me)).toBe("DELETING");
});
