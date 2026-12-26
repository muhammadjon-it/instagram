import { expect, test } from "@playwright/test";
import { alert, codeFor, PASSWORD, signIn, unique } from "./helpers.js";
import { addAccount, db } from "./people.js";
import {
  button,
  enableEmail,
  field,
  inside,
  item,
  logIn,
  more,
  post,
  shot,
} from "./security.js";

test.use({ viewport: { width: 1280, height: 900 } });
test.afterAll(() => db.$disconnect());

const login = (page, { username }, add = true) =>
  post(page, "/auth/login", { username, password: PASSWORD, add });
const switcher = (page) =>
  page.getByRole("dialog", { name: "Switch accounts" });

test("[005-AC35] [005-AC36] More on a computer and a phone, report a problem", async ({
  page,
}, info) => {
  const me = await addAccount("report");
  await signIn(page, me.username);
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto(`/${me.username}`);
  await more(page);
  for (const name of [
    "Settings",
    "Dark mode",
    "Report a problem",
    "Switch accounts",
    "Log out",
  ])
    await expect(item(page, name)).toBeVisible();
  await expect(item(page, "Your activity")).toHaveCount(0);
  await shot(page, info, "more-375");
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 1280, height: 900 });
  await more(page);
  await shot(page, info, "more-1280");
  await item(page, "Report a problem").click();
  const dialog = page.getByRole("dialog", { name: "Report a problem" });
  await expect(button(dialog, "Send")).toBeDisabled();
  const text = field(dialog, "What went wrong?");
  await text.fill("The feed is empty");
  await page.route("**/api/settings/problems", (route) => route.abort());
  await button(dialog, "Send").click();
  await expect(alert(dialog)).toBeVisible();
  await expect(text).toHaveValue("The feed is empty");
  await page.unroute("**/api/settings/problems");
  await button(dialog, "Try again").click();
  await expect(page.getByText("Thank you, your report is saved")).toBeVisible();
  expect(
    await db.problemReport.findMany({ where: { accountId: me.id } }),
  ).toMatchObject([{ text: "The feed is empty" }]);
  await more(page);
  await item(page, "Settings").click();
  await expect(page).toHaveURL("/settings");
});

test("[005-AC37] [005-AC38] add an account with 2FA, switch back, other tabs follow", async ({
  page,
  context,
}, info) => {
  const first = await addAccount("first");
  const second = await addAccount("second");
  await enableEmail(page, second);
  await signIn(page, first.username);
  await page.goto("/");
  await more(page);
  await item(page, "Switch accounts").click();
  await button(switcher(page), "Add account").click();
  await logIn(switcher(page), second.username);
  await expect(field(switcher(page), "Code")).toBeVisible();
  await field(switcher(page), "Code").fill(await codeFor(second.email));
  await page.keyboard.press("Enter");
  await inside(page, second);

  const tab = await context.newPage();
  await tab.goto("/settings/privacy");
  await expect(tab.getByRole("switch").first()).toBeVisible();
  await more(page);
  await item(page, "Switch accounts").click();
  await expect(
    switcher(page).getByRole("img", { name: "Current account" }),
  ).toBeVisible();
  await shot(page, info, "switch-1280");
  await switcher(page)
    .getByRole("button", { name: new RegExp(first.username) })
    .click();
  await inside(page, first);
  await expect(page.getByText(second.username)).toHaveCount(0);
  await expect(tab).toHaveURL("/");
  await inside(tab, first);
  await expect(tab.getByText(second.username)).toHaveCount(0);
});

test("[005-AC37] add an account by creating a new one, the old one stays", async ({
  page,
}, info) => {
  const first = await addAccount("before");
  const username = unique("fresh");
  const email = `${username}@example.test`;
  await signIn(page, first.username);
  await page.goto("/");
  await more(page);
  await item(page, "Switch accounts").click();
  await button(switcher(page), "Add account").click();
  await button(switcher(page), "Create new account").click();
  const form = switcher(page);
  await expect(form.getByRole("heading", { level: 1 })).toBeVisible();
  await button(form, "I already have an account").click();
  await expect(button(form, "Log in")).toBeVisible();
  await button(form, "Create new account").click();
  await field(form, "Mobile number or email").fill(email);
  await field(form, "Password").fill(PASSWORD);
  await form.getByLabel("Day").selectOption("31");
  await form.getByLabel("Month").selectOption("1");
  await form.getByLabel("Year").selectOption("2000");
  await field(form, "Full name (optional)").fill("Нав");
  await field(form, "Username").fill(username);
  await shot(page, info, "add-signup-1280");
  await form.locator("form button[type=submit]").click();
  await expect(field(form, "Code")).toBeVisible();
  await field(form, "Code").fill(await codeFor(email));
  await page.keyboard.press("Enter");
  await inside(page, { username });
  await more(page);
  await item(page, "Switch accounts").click();
  await switcher(page)
    .getByRole("button", { name: new RegExp(first.username) })
    .click();
  await inside(page, first);
});

test("[005-AC37] a sixth account is not added", async ({ page }) => {
  for (let i = 0; i < 5; i += 1)
    await login(page, await addAccount(`five${i}`));
  await page.goto("/");
  await more(page);
  await item(page, "Switch accounts").click();
  await expect(
    switcher(page).getByText("You can keep up to 5 accounts in one browser"),
  ).toBeVisible();
  await expect(button(switcher(page), "Add account")).toHaveCount(0);
});

test("[005-AC39] an ended session asks for the password", async ({ page }) => {
  const first = await addAccount("ended");
  const second = await addAccount("alive");
  await login(page, first);
  await login(page, second);
  await db.session.deleteMany({ where: { accountId: first.id } });
  await page.goto("/");
  await more(page);
  await item(page, "Switch accounts").click();
  const row = switcher(page).getByRole("button", {
    name: new RegExp(first.username),
  });
  await expect(row).toContainText("Log in again");
  await row.click();
  await expect(field(switcher(page), "Username, phone or email")).toHaveValue(
    first.username,
  );
  await field(switcher(page), "Password").fill(PASSWORD);
  await button(switcher(page), "Log in").click();
  await inside(page, first);
});

test("[005-AC40] log out of one account or of all", async ({ page }, info) => {
  const first = await addAccount("stay");
  const second = await addAccount("leave");
  await login(page, first);
  await login(page, second);
  await page.goto("/");
  await inside(page, second);
  await more(page);
  await item(page, "Log out").click();
  await shot(page, info, "logout-1280");
  await button(
    page.getByRole("dialog"),
    `Log out of @${second.username}`,
  ).click();
  await inside(page, first);
  await login(page, second);
  await page.goto("/");
  await more(page);
  await item(page, "Log out").click();
  await button(page.getByRole("dialog"), "Log out of all accounts").click();
  await expect(page).toHaveURL("/login");
  expect(
    await db.session.count({
      where: { accountId: { in: [first.id, second.id] } },
    }),
  ).toBe(0);
});
