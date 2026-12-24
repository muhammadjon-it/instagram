import { expect, test } from "@playwright/test";
import { codeFor, PASSWORD, unique } from "./helpers.js";
import { db } from "./people.js";
import { button, field, inside, item, logIn, more, post } from "./security.js";

test.use({ viewport: { width: 1280, height: 900 } });
test.afterAll(() => db.$disconnect());

async function signUp(page) {
  const username = unique("path");
  const email = `${username}@example.test`;
  await post(page, "/auth/signup", {
    email,
    password: PASSWORD,
    username,
    birthDate: "2000-01-01",
    displayName: "",
    language: "en",
  });
  await post(page, "/auth/signup/verify", {
    code: await codeFor(email),
    language: "en",
  });
  return { username, email };
}

test("[005-AC10] [005-AC17] [005-AC20] the whole way with two accounts", async ({
  page,
  browser,
}) => {
  const other = await browser.newPage();
  const friend = await signUp(other);
  await other.close();
  const me = await signUp(page);

  await page.goto("/settings/two-factor");
  await page.getByRole("radio", { name: /^Email/ }).check();
  await button(page, "Turn on").click();
  await field(page, "Current password").fill(PASSWORD);
  await button(page, "Continue").click();
  await expect(field(page, "Code")).toBeVisible();
  await field(page, "Code").fill(await codeFor(me.email));
  await button(page, "Confirm").click();
  const list = page.getByRole("list", { name: "Backup codes" });
  await expect(list).toBeVisible();
  const code = await list.getByRole("listitem").first().innerText();
  await button(page, "Done").click();

  await more(page);
  await item(page, "Log out").click();
  await expect(page).toHaveURL("/login");
  await logIn(page, me.username);
  await button(page, "Use a backup code").click();
  await field(page, "Backup code").fill(code);
  await button(page, "Log in").click();
  await inside(page, me);
  await page.goto("/settings/two-factor");
  await expect(page.getByText("Backup codes left: 7")).toBeVisible();

  await more(page);
  await item(page, "Switch accounts").click();
  const dialog = page.getByRole("dialog", { name: "Switch accounts" });
  await button(dialog, "Add account").click();
  await logIn(dialog, friend.username);
  await expect(page).toHaveURL("/");
  await inside(page, friend);
});
