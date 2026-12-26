import { expect, test } from "@playwright/test";
import { alert, codeFor, mailsTo, PASSWORD } from "./helpers.js";
import { addAccount, db } from "./people.js";
import { button, enableEmail, field, inside, logIn, shot } from "./security.js";

test.use({ viewport: { width: 1280, height: 900 } });
test.afterAll(() => db.$disconnect());

test("[005-AC1] [005-AC2] [005-AC3] [005-AC5] [005-AC6] forgotten password from login to the new password", async ({
  page,
}, info) => {
  const me = await addAccount("forgot");
  await page.goto("/login");
  await page.getByRole("link", { name: "Forgot password?" }).click();
  await field(page, "Username, phone or email").fill(me.email);
  await shot(page, info, "recovery-1280");
  await button(page, "Send code").click();
  await expect(field(page, "Code")).toBeFocused();
  await expect(
    page.getByRole("button", { name: /Send again|Resend/ }),
  ).toBeDisabled();
  const code = await codeFor(me.email);
  await field(page, "Code").fill(code === "111111" ? "222222" : "111111");
  await page.keyboard.press("Enter");
  await expect(alert(page)).toBeVisible();
  await expect(field(page, "New password")).toHaveCount(0);
  await field(page, "Code").fill(code);
  await page.keyboard.press("Enter");

  await field(page, "New password").fill("12345");
  await button(page, "Save password").click();
  await expect(page.locator("[aria-invalid=true]")).toBeVisible();
  await expect(page.getByText("Use at least 6 characters")).toBeVisible();
  await field(page, "New password").fill("sadbarg-2027");
  await button(page, "Save password").click();
  await expect(page).toHaveURL("/login");
  await expect(
    page.getByText("Your password is updated. Log in with the new one."),
  ).toBeVisible();
  await logIn(page, me.username);
  await expect(alert(page)).toHaveText("Wrong login or password");
  await logIn(page, me.username, "sadbarg-2027");
  await inside(page, me);
});

test("[005-AC1] an unknown account looks the same and gets no email", async ({
  page,
}) => {
  await page.goto("/password/reset");
  await field(page, "Username, phone or email").fill("nobody@example.test");
  await button(page, "Send code").click();
  await expect(
    page.getByText("If the account nobody@example.test exists"),
  ).toBeVisible();
  expect(await mailsTo("nobody@example.test")).toEqual([]);
});

test("[005-AC17] [005-AC18] the second step asks for the email code", async ({
  page,
}, info) => {
  const me = await addAccount("second");
  await enableEmail(page, me);
  await page.goto("/login");
  await logIn(page, me.username);
  await expect(
    page.getByRole("heading", { name: "Confirm your login" }),
  ).toBeVisible();
  await expect(page.getByText(me.email)).toHaveCount(0);
  await expect(page.getByText("@example.test")).toBeVisible();
  await shot(page, info, "second-step-1280");
  expect((await page.request.get("/api/auth/me")).status()).toBe(401);
  await field(page, "Code").fill(await codeFor(me.email));
  await page.keyboard.press("Enter");
  await inside(page, me);
});

test("[005-AC20] [005-AC49] a backup code works once, a network error keeps the code", async ({
  page,
}) => {
  const me = await addAccount("backup");
  const [code] = await enableEmail(page, me);
  await page.goto("/login");
  await logIn(page, me.username);
  await button(page, "Use a backup code").click();
  await field(page, "Backup code").fill(code);
  await page.route("**/api/auth/two-factor", (route) => route.abort());
  await button(page, "Log in").click();
  await expect(alert(page)).toBeVisible();
  await expect(field(page, "Backup code")).toHaveValue(code);
  await page.unroute("**/api/auth/two-factor");
  await button(page, "Try again").click();
  await inside(page, me);
  const left = await (await page.request.get("/api/security")).json();
  expect(left.twoFactor.backupCodesLeft).toBe(7);
});

test("[005-AC22] five wrong codes return to the password with a block", async ({
  page,
}) => {
  const me = await addAccount("wrong");
  await enableEmail(page, me);
  await page.goto("/login");
  await logIn(page, me.username);
  await button(page, "Use a backup code").click();
  for (let i = 0; i < 5; i += 1) {
    await field(page, "Backup code").fill(`0000000${i}`);
    await button(page, "Log in").click();
    if (i < 4) await expect(alert(page)).toBeVisible();
    await expect(button(page, "Log in")).not.toHaveAttribute(
      "aria-busy",
      "true",
    );
  }
  await expect(field(page, "Password")).toBeVisible();
  await expect(page.getByText(/Try again in \d:\d\d/)).toBeVisible();
  await field(page, "Password").fill(PASSWORD);
  await expect(button(page, "Log in")).toBeDisabled();
});

test("[005-AC44] an account waiting for deletion returns only after the button", async ({
  page,
}, info) => {
  const me = await addAccount("restore", {
    state: "DELETING",
    deleteAt: new Date(Date.now() + 5 * 86_400_000),
  });
  const state = async () =>
    (await db.account.findUnique({ where: { id: me.id } })).state;
  await page.goto("/login");
  await logIn(page, me.username);
  await expect(
    page.getByRole("heading", { name: "This account is waiting for deletion" }),
  ).toBeVisible();
  await shot(page, info, "restore-1280");
  await button(page, "Back").click();
  await expect(field(page, "Username, phone or email")).toHaveValue(
    me.username,
  );
  expect(await state()).toBe("DELETING");
  await logIn(page, me.username);
  await button(page, "Cancel deletion").click();
  await inside(page, me);
  expect(await state()).toBe("ACTIVE");
});
