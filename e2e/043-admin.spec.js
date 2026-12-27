import { expect, test } from "@playwright/test";
import { signIn } from "./helpers.js";
import { addAccount, db, publish } from "./people.js";
import { photo } from "./posts.js";

const shot = (page, name) =>
  page.screenshot({ path: `changes/043-admin-panel/evidence/${name}.png` });
const report = (page, targetId, reason, kind = "POST") =>
  page.request.post("/api/reports", { data: { kind, targetId, reason } });
const panel = async (page, user) => {
  await signIn(page, user.username);
  await page.goto("/admin");
};

async function world(page, language = "en") {
  const admin = await addAccount("boss", {
    role: "ADMIN",
    profile: { language },
  });
  const author = await addAccount("author");
  const reader = await addAccount("reader");
  const second = await addAccount("second");
  const id = await publish(page, author, [await photo()], {
    caption: "Reported picture",
  });
  const postId = Array.isArray(id) ? id[0] : (id?.id ?? id);
  await signIn(page, reader.username);
  expect((await report(page, postId, "HATE")).ok()).toBe(true);
  const comment = await db.comment.create({
    data: { postId, authorId: author.id, body: "Reported comment" },
  });
  await report(page, comment.id, "SPAM", "COMMENT");
  await signIn(page, second.username);
  await report(page, postId, "SPAM");
  return { admin, author, reader, second, postId, comment };
}

test.beforeEach(async () => {
  await db.report.deleteMany();
  await db.adminAction.deleteMany();
});

test("[043-AC1] a common user has no Admin item and no page", async ({
  page,
}) => {
  const user = await addAccount("common");
  await panel(page, user);
  await expect(page.getByRole("heading", { name: "Admin panel" })).toHaveCount(
    0,
  );
  await page.goto("/");
  await page.getByRole("button", { name: "More" }).first().click();
  await expect(page.getByRole("menuitem", { name: "Settings" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Admin panel" })).toHaveCount(
    0,
  );
});

test("[043-AC17] the admin logs in with the form, sees only the panel and is not found by others", async ({
  page,
}) => {
  const admin = await addAccount("boss", { role: "ADMIN" });
  const other = await addAccount("other");
  await page.goto("/login");
  await page.getByLabel(/Username, phone or email/).fill(admin.username);
  await page.getByLabel("Password", { exact: true }).fill("sanjish-2026");
  await page.keyboard.press("Enter");
  const title = page.getByRole("heading", { name: "Admin panel" });
  await expect(title).toBeVisible();
  // Ҳар суроғаи дигар низ танҳо панел аст, меню ва Create нестанд.
  for (const path of ["/reels", "/direct", `/${other.username}`, "/admin"]) {
    await page.goto(path);
    await expect(title).toBeVisible();
    await expect(page.getByRole("navigation")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Create" })).toHaveCount(0);
  }
  await page.getByLabel("Language").selectOption("ru");
  await expect(
    page.getByRole("heading", { name: "Панель админа" }),
  ).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Выйти" }).click();
  await expect(page).toHaveURL(/login/);

  await signIn(page, other.username);
  await page.goto(`/${admin.username}`);
  await expect(
    page.locator("main").getByText(/available|not found/i),
  ).toBeVisible();
  await expect(page.getByText(admin.username)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Follow" })).toHaveCount(0);
  await shot(page, "043-AC17-stranger");
});

test("[043-AC3] [043-AC4] [043-AC8] [043-AC14] the admin sees the picture and hides it, the next report opens", async ({
  page,
}) => {
  const { admin, author, reader, postId } = await world(page);
  await panel(page, admin);
  const rows = page.getByRole("list", { name: "Reports" }).getByRole("button");
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText("Reported picture");
  await rows.first().click();
  const picture = page.getByRole("img", { name: "File 1 of 1" });
  await expect(picture).toBeVisible();
  await expect
    .poll(() => picture.evaluate((img) => img.naturalWidth))
    .toBeGreaterThan(0);
  await shot(page, "043-AC4-desktop");
  await page.getByRole("button", { name: "Hide", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByText("Hate or insults").click();
  await expect(dialog.getByRole("radio", { name: "Hate" })).toBeChecked();
  await shot(page, "043-AC8-dialog");
  await dialog.getByRole("button", { name: "Hide", exact: true }).click();
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Reported comment").last()).toBeVisible();

  await signIn(page, reader.username);
  expect((await page.request.get(`/api/posts/${postId}`)).status()).toBe(403);
  await signIn(page, author.username);
  await page.goto("/notifications");
  await expect(
    page.getByText("Your content was hidden for breaking the rules"),
  ).toBeVisible();
  await expect(page.getByText(/: Hate or insults/)).toBeVisible();
});

test("[043-AC10] [043-AC13] [043-AC15] ban from the user list, login shows why, the journal keeps it", async ({
  page,
}) => {
  const admin = await addAccount("boss", { role: "ADMIN" });
  const victim = await addAccount("victim");
  await panel(page, admin);
  await page.getByRole("button", { name: "Users", exact: true }).click();
  await page.getByRole("searchbox").fill(victim.username);
  const row = page.getByRole("listitem").filter({ hasText: victim.username });
  await expect(row).toHaveCount(1);
  await row.getByRole("button", { name: "Ban account" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Ban account" })
    .click();
  await expect(row.getByText("Banned")).toBeVisible();
  await page.getByRole("button", { name: "Journal" }).click();
  await expect(
    page.getByRole("listitem").filter({ hasText: victim.username }),
  ).toContainText("banned the account");
  const login = await page.request.post("/api/auth/login", {
    data: { username: victim.username, password: "sanjish-2026" },
  });
  expect(login.status()).toBe(403);
  expect((await login.json()).code).toBe("ACCOUNT_BANNED");
});

for (const [language, width, theme] of [
  ["tg", 360, "LIGHT"],
  ["ru", 360, "DARK"],
  ["en", 1440, "DARK"],
])
  test(`[043-AC16] layout ${language} ${width} ${theme}`, async ({ page }) => {
    const { admin } = await world(page, language);
    await db.profile.update({
      where: { accountId: admin.id },
      data: { theme },
    });
    await page.setViewportSize({ width, height: 800 });
    await panel(page, admin);
    const row = page.getByText("Reported picture").first();
    await expect(row).toBeVisible();
    await shot(page, `043-AC16-${language}-${width}-list`);
    // Танҳо бо клавиатура.
    const button = page.getByRole("button").filter({ has: row }).first();
    await button.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("img[alt*='1']").last()).toBeVisible();
    await page.waitForTimeout(400);
    await shot(page, `043-AC16-${language}-${width}-report`);
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      ),
    ).toBeLessThanOrEqual(0);
  });
