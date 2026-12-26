import { expect, test } from "@playwright/test";
import { alert, codeFor, mailsTo, unique } from "./helpers.js";

const box = (page, name) => page.getByLabel(name, { exact: true });
const submit = (page) => page.getByRole("button", { name: "Submit" });
const confirm = (page) => page.getByRole("button", { name: "Confirm" });

const CONTACT = "Mobile number or email";
async function fill(page, changes = {}) {
  const username = unique();
  const form = {
    [CONTACT]: `${username}@example.test`,
    Password: "gulu-bulbul",
    Day: "5",
    Month: "3",
    Year: "2001",
    "Full name (optional)": "",
    Username: username,
    ...changes,
  };
  for (const [name, value] of Object.entries(form))
    if (["Day", "Month", "Year"].includes(name))
      await box(page, name).selectOption(value);
    else await box(page, name).fill(value);
  return { email: form[CONTACT].toLowerCase(), username: form.Username };
}

test.beforeEach(({ page }) => page.goto("/signup"));

test("[002-AC3] [002-AC27] right code creates one account and opens Home", async ({
  page,
}) => {
  const { email, username } = await fill(page, {
    "Full name (optional)": "Test Person",
  });
  await submit(page).dblclick();
  await expect(page.getByText(email)).toBeVisible();
  expect(await mailsTo(email)).toHaveLength(1);
  await box(page, "Code").fill(await codeFor(email));
  await confirm(page).dblclick();
  await expect(page).toHaveURL("/");
  await expect(page.getByText(`@${username}`).first()).toBeVisible();
  const { account } = await (await page.request.get("/api/auth/me")).json();
  expect(account).toMatchObject({
    username,
    displayName: "Test Person",
    accountType: "PERSONAL",
    visibility: "PUBLIC",
    language: "en",
  });
});

test("[002-AC2] [002-AC36] code and account use the chosen language", async ({
  page,
}) => {
  await page.getByRole("combobox", { name: "Language" }).selectOption("ru");
  await page.reload();
  const email = `${unique()}@example.test`;
  await page.getByLabel("Номер телефона или почта").fill(email);
  await page.getByLabel("Пароль", { exact: true }).fill("gulu-bulbul");
  await page.getByLabel("День").selectOption("1");
  await page.getByLabel("Месяц").selectOption("1");
  await page.getByLabel("Год").selectOption("2000");
  await page.getByLabel("Имя пользователя").fill(email.split("@")[0]);
  await page.getByRole("button", { name: "Отправить" }).click();
  await page.getByLabel("Код", { exact: true }).fill(await waitCode(email));
  expect((await mailsTo(email))[0].subject).toContain("Код");
  await page.getByRole("button", { name: "Подтвердить" }).click();
  await expect(page).toHaveURL("/");
  const { account } = await (await page.request.get("/api/auth/me")).json();
  expect(account.language).toBe("ru");
});

async function waitCode(email) {
  await expect.poll(async () => (await mailsTo(email)).length).toBe(1);
  return codeFor(email);
}

test("[002-AC9] empty and invalid fields show their own errors", async ({
  page,
}) => {
  await submit(page).click();
  for (const text of [
    "Enter your mobile number or email",
    "Enter your password",
    "Choose your date of birth",
    "Enter a username",
  ])
    await expect(page.getByText(text)).toBeVisible();
  await expect(box(page, CONTACT)).toBeFocused();
  const { email } = await fill(page, {
    [CONTACT]: "not-an-email",
    Day: "31",
    Month: "2",
  });
  await submit(page).click();
  await expect(page.getByText("This email is not valid")).toBeVisible();
  await expect(page.getByText("This date does not exist")).toBeVisible();
  expect(await mailsTo(email)).toHaveLength(0);
});

test("[002-AC30] [002-AC31] broken rules are named", async ({ page }) => {
  const cases = [
    [{ Username: ".dot" }, "A dot cannot be first, last or doubled"],
    [{ Username: "a b" }, "Use only Latin letters"],
    [{ Username: "a".repeat(31) }, "Use at most 30 characters"],
    [{ Password: "short" }, "Use at least 6 characters"],
    [{ Password: "123456" }, "This password is too common"],
    [{ Username: "same_name", Password: "same_name" }, "must differ"],
    [{ Year: String(new Date().getFullYear() - 5) }, "at least 13"],
  ];
  for (const [change, text] of cases) {
    const { email } = await fill(page, change);
    await submit(page).click();
    await expect(page.getByText(text), text).toBeVisible();
    expect(await mailsTo(email)).toHaveLength(0);
  }
});

test("[002-AC8] taken name is shown at its field, also after the code", async ({
  page,
}) => {
  await fill(page, { Username: "ALI" });
  await submit(page).click();
  await expect(page.getByText("This username is taken")).toBeVisible();

  const { email } = await fill(page);
  await submit(page).click();
  await expect(box(page, "Code")).toBeVisible();
  await page.route("**/signup/verify", (route) =>
    route.fulfill({
      status: 409,
      json: {
        code: "VALIDATION_FAILED",
        messageKey: "errors.validationFailed",
        fieldErrors: { username: { code: "TAKEN" } },
      },
    }),
  );
  await box(page, "Code").fill(await codeFor(email));
  await confirm(page).click();
  await expect(page.getByText("This username is taken")).toBeVisible();
  await expect(box(page, CONTACT)).toHaveValue(email);
  await page.unroute("**/signup/verify");

  const username = unique("second");
  await box(page, "Username").fill(username);
  await submit(page).click();
  await box(page, "Code").fill(await codeFor(email));
  expect(await mailsTo(email)).toHaveLength(1);
  await confirm(page).click();
  await expect(page.getByText(`@${username}`).first()).toBeVisible();
});

test("[002-AC4] [002-AC5] wrong code is refused, the fifth one kills it", async ({
  page,
}) => {
  const { email } = await fill(page);
  await submit(page).click();
  await expect(box(page, "Code")).toBeVisible();
  const right = await codeFor(email);
  const wrong = right === "000000" ? "111111" : "000000";
  for (let i = 1; i <= 5; i += 1) {
    await box(page, "Code").fill(wrong);
    const answer = page.waitForResponse("**/signup/verify");
    await confirm(page).click();
    await answer;
    await expect(alert(page)).toHaveText(
      i < 5 ? "The code is wrong" : "No attempts left. Get a new code",
    );
  }
  await box(page, "Code").fill(right);
  await confirm(page).click();
  await expect(alert(page)).toHaveText("No attempts left. Get a new code");
});

test("[002-AC6] [002-AC35] resend waits and shows the time left", async ({
  page,
}) => {
  await fill(page);
  await submit(page).click();
  const resend = page.getByRole("button", { name: /Send again in 0:5\d/ });
  await expect(resend).toBeDisabled();
});

test("[002-AC7] failed email keeps the form and allows a retry", async ({
  page,
}) => {
  const username = unique();
  const email = `fail-${username}@example.test`;
  await fill(page, { [CONTACT]: email, Username: username });
  await submit(page).click();
  await expect(alert(page)).toHaveText(
    "The code was not sent, please try again later",
  );
  await expect(box(page, "Password")).toHaveValue("gulu-bulbul");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(box(page, "Code")).toBeVisible();
});

test("[002-AC36] language chosen on the code step goes to the account", async ({
  page,
}) => {
  const { email } = await fill(page);
  await submit(page).click();
  await expect(box(page, "Code")).toBeVisible();
  await page.getByRole("combobox", { name: "Language" }).selectOption("ru");
  await box(page, "Код").fill(await codeFor(email));
  await page.getByRole("button", { name: "Подтвердить" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
});
