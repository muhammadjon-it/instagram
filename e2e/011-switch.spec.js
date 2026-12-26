import { expect, test } from "@playwright/test";
import {
  addAccount,
  addBusiness,
  addFollow,
  button,
  db,
  shot,
  signIn,
} from "./business.js";

test.afterAll(() => db.$disconnect());

const state = async ({ id }) => {
  const { accountType, visibility, business } =
    await db.account.findUniqueOrThrow({
      where: { id },
      include: { business: true },
    });
  return [accountType, visibility, business];
};
const openSteps = async (page) => {
  await page.goto("/settings/business");
  await button(page, "Switch to Business").click();
  return page.getByRole("dialog");
};

test("[011-AC1] [011-AC2] [011-AC7] [011-AC8] [011-AC9] [011-AC15] a public account becomes Business in four steps, viewers see only the allowed contact", async ({
  page,
}) => {
  const [me, viewer] = [await addAccount("shop"), await addAccount("viewer")];
  await signIn(page, me.username);
  await page.goto("/settings");
  await page.getByRole("link", { name: "Account type and tools" }).click();
  await expect(page.getByText("Personal account")).toBeVisible();
  await button(page, "Switch to Business").click();
  const box = page.getByRole("dialog");
  await expect(box.getByRole("heading")).toHaveText("What Business gives you");
  await shot(page, "011-AC2-1-features");
  await button(box, "Next").click();
  await expect(button(box, "Next")).toBeDisabled();
  await expect(box.getByRole("radio")).toHaveCount(18);
  await box.getByRole("radio", { name: "Restaurant" }).check();
  await shot(page, "011-AC2-2-category");
  await button(box, "Next").click();

  // Почтаи вуруд худкор навишта намешавад ва ҳама иҷозатҳо хомӯшанд.
  await expect(box.getByLabel("Contact email")).toHaveValue("");
  for (const name of ["phone", "email", "address"])
    await expect(
      box.getByRole("switch", { name: `Show ${name} on profile` }),
    ).toBeDisabled();
  await box.getByLabel("Phone", { exact: true }).fill("12");
  await box.getByLabel("Contact email").fill("cafe@example.tj");
  await button(box, "Next").click();
  await expect(box.getByText(/Use 7 to 15 digits/)).toBeVisible();
  await box.getByLabel("Phone", { exact: true }).fill("+992 90 123-45-67");
  await box.getByRole("switch", { name: "Show phone on profile" }).click();
  await shot(page, "011-AC2-3-contact");
  await button(box, "Next").click();
  await expect(box.getByRole("alert")).toHaveCount(0);
  await shot(page, "011-AC2-4-confirm");
  // То тасдиқ ҳеҷ чиз сабт намешавад.
  expect(await state(me)).toEqual(["PERSONAL", "PUBLIC", null]);
  await button(box, "Switch to Business").click();
  await expect(page).toHaveURL("/business");
  await expect(
    page.getByRole("heading", { name: "Professional dashboard" }),
  ).toBeVisible();
  const [type, , row] = await state(me);
  expect([type, row.phone, row.showPhone, row.showEmail]).toEqual([
    "BUSINESS",
    "+992901234567",
    true,
    false,
  ]);

  await page.goto(`/${me.username}`);
  await expect(page.getByText("Restaurant")).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Professional dashboard/ }),
  ).toBeVisible();
  await shot(page, "011-AC15-own-profile");

  await page.goto("about:blank");
  await page.context().clearCookies();
  await signIn(page, viewer.username);
  await page.goto(`/${me.username}`);
  await expect(page.getByText("Restaurant")).toBeVisible();
  await button(page, "Contact").click();
  await expect(box.getByRole("link")).toHaveCount(1);
  await expect(box.getByRole("link")).toHaveAttribute(
    "href",
    "tel:+992901234567",
  );
  expect(await page.content()).not.toContain("cafe@example.tj");
  await shot(page, "011-AC9-contact");
});

test("[011-AC3] [011-AC4] a private account is warned; closing the window changes nothing", async ({
  page,
}) => {
  const [me, fan] = [
    await addAccount("closed", { visibility: "PRIVATE" }),
    await addAccount("fan"),
  ];
  await addFollow(fan, me, "PENDING");
  await signIn(page, me.username);
  const toConfirm = async () => {
    const box = await openSteps(page);
    await button(box, "Next").click();
    await box.getByRole("radio", { name: "Blogger" }).check();
    await button(box, "Next").click();
    await button(box, "Next").click();
    await expect(box.getByRole("alert")).toContainText(
      "everyone will see your profile and all earlier posts",
    );
    return box;
  };
  let box = await toConfirm();
  await shot(page, "011-AC3-private-warning");
  await page.keyboard.press("Escape");
  await expect(box).toBeHidden();
  expect(await state(me)).toEqual(["PERSONAL", "PRIVATE", null]);
  box = await toConfirm();
  await button(box, "Cancel").click();
  expect(await state(me)).toEqual(["PERSONAL", "PRIVATE", null]);

  box = await toConfirm();
  await button(box, "Make profile public and switch to Business").click();
  await expect(page).toHaveURL("/business");
  expect((await state(me)).slice(0, 2)).toEqual(["BUSINESS", "PUBLIC"]);
  const follow = await db.follow.findFirst({ where: { followerId: fan.id } });
  expect(follow.status).toBe("ACCEPTED");
});

test("[011-AC5] [011-AC6] [011-AC8] Business cannot be private; edit the contact; the way back hides everything", async ({
  page,
}) => {
  const me = await addBusiness("firm", {
    phone: "+992901234567",
    showPhone: true,
  });
  await signIn(page, me.username);
  await page.goto("/settings/privacy");
  await expect(
    page.getByRole("switch", { name: "Private account" }),
  ).toBeDisabled();

  await page.goto("/settings/business");
  await page.getByLabel("Category").selectOption("BEAUTY");
  await page.getByLabel("Phone", { exact: true }).fill("");
  await page.getByLabel("Address", { exact: true }).fill("Dushanbe, Rudaki 1");
  await page.getByRole("switch", { name: "Show address on profile" }).click();
  await button(page, "Save").click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  const [, , row] = await state(me);
  expect([row.category, row.phone, row.showPhone, row.address]).toEqual([
    "BEAUTY",
    null,
    false,
    "Dushanbe, Rudaki 1",
  ]);
  await shot(page, "011-AC8-edit");

  await button(page, "Switch back to personal").click();
  const box = page.getByRole("dialog");
  await shot(page, "011-AC6-back");
  await button(box, "Switch back to personal").click();
  await expect(page.getByText("Personal account")).toBeVisible();
  await expect(box).toBeHidden();
  await page.goto(`/${me.username}`);
  await expect(page.getByRole("tab").first()).toBeVisible();
  await expect(page.getByText("Beauty")).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: /Professional dashboard/ }),
  ).toHaveCount(0);
  await page.goto("/business");
  await expect(
    page.getByRole("heading", { name: /only for Business/ }),
  ).toBeVisible();
  const [type, visibility, kept] = await state(me);
  expect([type, visibility, kept.address]).toEqual([
    "PERSONAL",
    "PUBLIC",
    "Dushanbe, Rudaki 1",
  ]);
});
