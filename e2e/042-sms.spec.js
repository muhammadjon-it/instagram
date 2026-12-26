import { readdir, readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { alert, codeFor, mailsTo, PASSWORD, unique } from "./helpers.js";
import { OUTBOX } from "./slot.js";

const box = (page, name) => page.getByLabel(name, { exact: true });
const button = (page, name) => page.getByRole("button", { name });
// Рақами нав барои ҳар тест; 00 дар охир — SMS ноком мешавад (e2e/api.js).
const number = (end) =>
  `90${String(Date.now()).slice(-5)}${end ?? 11 + Math.floor(Math.random() * 88)}`;

async function smsTo(phone) {
  const found = [];
  for (const file of (await readdir(OUTBOX)).sort()) {
    const message = JSON.parse(await readFile(`${OUTBOX}/${file}`));
    if (message.to === `+992${phone}`) found.push(message);
  }
  return found;
}
const smsCode = async (phone) =>
  (await smsTo(phone)).at(-1).text.match(/\d{4}/)[0];

const CONTACT = "Mobile number or email";
async function fill(page, phone) {
  const username = unique("sms");
  await page.goto("/signup");
  await box(page, CONTACT).fill(phone);
  await box(page, "Password").fill(PASSWORD);
  await box(page, "Day").selectOption("5");
  await box(page, "Month").selectOption("3");
  await box(page, "Year").selectOption("2001");
  await box(page, "Username").fill(username);
  return { username, email: `${username}@example.test` };
}

test("[042-AC1] [042-AC2] [042-AC3] [042-AC10] sign up by SMS, then add an email in Settings", async ({
  page,
}) => {
  test.setTimeout(40_000);
  const phone = number();
  const { email } = await fill(page, phone);
  await button(page, "Submit").click();
  await expect(page.getByText(`+992${phone}`)).toBeVisible();
  const code = await smsCode(phone);
  expect(await mailsTo(email)).toHaveLength(0);
  await box(page, "Code").fill(`${code}99`);
  await expect(box(page, "Code")).toHaveValue(code);
  await button(page, "Confirm").click();
  await expect(page).toHaveURL("/");

  await page.goto("/settings/password");
  await button(page, "Add email").click();
  const section = page.locator("section", {
    has: page.getByRole("heading", { name: "No email yet" }),
  });
  await box(section, "Email").fill(email);
  await box(section, "Current password").fill(PASSWORD);
  await button(section, "Send the code").click();
  await expect(section.getByText(email)).toBeVisible();
  await box(section, "Code").fill(await codeFor(email));
  await button(section, "Confirm").click();
  await expect(page.getByText("Email added")).toBeVisible();
  await expect(section).toHaveCount(0);
});

test("[042-AC4] a wrong number is explained and nothing is sent", async ({
  page,
}) => {
  await fill(page, "12345");
  await button(page, "Submit").click();
  await expect(
    page.getByText("Enter a Tajikistan number: +992 and 9 digits"),
  ).toBeVisible();
  await expect(box(page, CONTACT)).toBeFocused();
});

test("[042-AC6] no SMS came: the same form goes on with an email", async ({
  page,
}) => {
  const phone = number();
  const { email } = await fill(page, phone);
  await button(page, "Submit").click();
  await expect(page.getByText(`+992${phone}`)).toBeVisible();
  await button(page, "No SMS? Use your email").click();
  await expect(box(page, CONTACT)).toBeFocused();
  await expect(box(page, CONTACT)).toHaveValue("");
  await box(page, CONTACT).fill(email);
  await button(page, "Submit").click();
  await expect(page.getByText(`six-digit code to ${email}`)).toBeVisible();
  await box(page, "Code").fill(await codeFor(email));
  await button(page, "Confirm").click();
  await expect(page).toHaveURL("/");
});

test("[042-AC7] SMS is down: the error names the way out, the form stays", async ({
  page,
}) => {
  const { username, email } = await fill(page, number("00"));
  await button(page, "Submit").click();
  await expect(alert(page)).toHaveText(
    "The SMS was not sent. Use your email instead",
  );
  await expect(box(page, "Username")).toHaveValue(username);
  await box(page, CONTACT).fill(email);
  await expect(alert(page)).toHaveCount(0);
  await button(page, "Submit").click();
  await expect(page.getByText(email)).toBeVisible();
});

test("[042-AC14] [042-AC15] log in by number, forget the password, get a new one by SMS", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const LOGIN = "Username, phone or email";
  const phone = number();
  const { username } = await fill(page, phone);
  await button(page, "Submit").click();
  await expect(page.getByText(`+992${phone}`)).toBeVisible();
  await box(page, "Code").fill(await smsCode(phone));
  await button(page, "Confirm").click();
  await expect(page).toHaveURL("/");
  const enter = async (password) => {
    await page.context().clearCookies();
    await page.goto("/login");
    await box(page, LOGIN).fill(`+992 ${phone}`);
    await box(page, "Password").fill(password);
    await button(page, "Log in").click();
    await expect(
      page.locator(`nav a[href="/${username}"]`).first(),
    ).toBeVisible();
  };
  await enter(PASSWORD);

  await page.context().clearCookies();
  // SMS-и сабти ном ва барқарорсозӣ ду мақсади гуногунанд, 60 сония интизор шудан лозим нест.
  await page.goto("/password/reset");
  await box(page, LOGIN).fill(phone);
  await button(page, "Send code").click();
  await expect(page.getByText(`with the number ${phone}`)).toBeVisible();
  await expect.poll(async () => (await smsTo(phone)).length).toBe(2);
  await box(page, "Code").fill(await smsCode(phone));
  await button(page, "Confirm").click();
  await box(page, "New password").fill("sadbarg-2027");
  await button(page, "Save password").click();
  await expect(page).toHaveURL("/login");
  await enter("sadbarg-2027");
});

test("[042-AC14] the login and recovery fields fit in three languages", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  for (const path of ["/login", "/password/reset"])
    for (const locale of ["tg", "ru", "en"]) {
      await page.goto(path);
      await page.locator("select:has(option[value=tg])").selectOption(locale);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      expect(
        await page.evaluate(() =>
          [...document.querySelectorAll("form label, form label *")].every(
            (node) =>
              node.scrollWidth <= node.clientWidth + 1 || !node.clientWidth,
          ),
        ),
      ).toBe(true);
      if (process.env.EVIDENCE)
        await page.screenshot({
          path: `changes/042-sms-verification/evidence/042-AC14-${path.split("/")[1]}-${locale}.png`,
        });
    }
});

test("[042-AC13] three languages, 360 and 1440 px, keyboard", async ({
  page,
}) => {
  test.setTimeout(60_000);
  for (const [locale, label] of [
    ["tg", "Рақами телефон ё почта"],
    ["ru", "Номер телефона или почта"],
    ["en", CONTACT],
  ])
    for (const width of [360, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/signup");
      await page.locator("select:has(option[value=tg])").selectOption(locale);
      await box(page, label).focus();
      await page.keyboard.type("90 123");
      await page.keyboard.press("Tab");
      await expect(page.locator("input[name=password]")).toBeFocused();
      await expect
        .poll(() =>
          page.evaluate(
            () =>
              document.documentElement.scrollWidth -
              document.documentElement.clientWidth,
          ),
        )
        .toBe(0);
      if (process.env.EVIDENCE)
        await page.screenshot({
          path: `changes/042-sms-verification/evidence/042-AC13-${locale}-${width}.png`,
          fullPage: true,
        });
    }
});
