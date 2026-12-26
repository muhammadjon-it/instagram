// Note (R-115, R-153): навиштан, аудитория, ҷавоб, 24 соат. Сурат: EVIDENCE=1 → design/check/mobile/.
import { expect, test } from "@playwright/test";
import { signIn } from "./helpers.js";
import { addAccount, addFollow, db } from "./people.js";
import { button } from "./posts.js";
import { toast } from "./stories.js";

test.afterAll(() => db.$disconnect());
// Баъди сохтани экран ин сатрро бардоред.
test.fixme(
  true,
  "013: экрани Note ҳанӯз сохта нашудааст, сервераш дар 013-notes.test.js",
);
const shot = (page, name) =>
  process.env.EVIDENCE &&
  page.screenshot({ path: `design/check/mobile/${name}.png` });
const dialog = (page) => page.getByRole("dialog");
const row = (page) => page.getByRole("region", { name: "Notes" });

async function trio() {
  const [me, friend, stranger] = [
    await addAccount("author"),
    await addAccount("friend"),
    await addAccount("stranger"),
  ];
  await addFollow(me, friend);
  await addFollow(friend, me);
  return { me, friend, stranger };
}

for (const [width, height] of [
  [393, 852],
  [1440, 900],
])
  test(`[013-R115] [013-R153] ${width}px: write, a friend answers, a stranger and a blocked friend see nothing, gone after 24 hours`, async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width, height });
    const { me, friend, stranger } = await trio();
    await signIn(page, me.username);
    await page.goto(`/${me.username}`);
    const empty = button(page.locator("main"), "Leave a note...");
    const { width: w, height: h } = await empty.boundingBox();
    expect([w, h]).toEqual([72, 41]);
    await empty.click();
    const field = dialog(page).getByLabel("Note text");
    const send = button(dialog(page), "Share");
    await expect(send).toBeDisabled();
    await field.fill("я".repeat(61));
    await expect(dialog(page)).toContainText("61/60");
    await expect(send).toBeDisabled();
    await field.fill("Салом аз Душанбе");
    await expect(dialog(page)).toContainText("16/60");
    await shot(page, `note-new-${width}`);
    await send.click();
    await expect(toast(page, "Note shared")).toBeVisible();
    const mine = page.getByRole("button", { name: /^Your note: Салом/ });
    await expect(mine).toBeVisible();
    await shot(page, `note-profile-${width}`);

    // Дӯст дар Messages ва профил мебинад ва ҷавоб медиҳад.
    await signIn(page, friend.username);
    await page.goto("/direct");
    await expect(row(page).getByRole("listitem")).toHaveCount(2);
    await expect(row(page).getByRole("listitem").first()).toContainText(
      "Your note",
    );
    await shot(page, `note-row-${width}`);
    const theirs = page.getByRole("button", {
      name: `Note from @${me.username}: Салом аз Душанбе`,
    });
    await theirs.click();
    await dialog(page).getByLabel("Reply").fill("Хуш омадед");
    await shot(page, `note-reply-${width}`);
    await button(dialog(page), "Send").click();
    await expect(toast(page, "Reply sent")).toBeVisible();
    const [message] = await db.message.findMany({
      where: { senderId: friend.id },
    });
    expect(message.body).toContain("Хуш омадед");
    await page.goto(`/${me.username}`);
    await expect(theirs).toBeVisible();

    // Бегона не.
    await signIn(page, stranger.username);
    for (const path of [`/${me.username}`, "/direct"]) {
      await page.goto(path);
      await expect(page.locator("main [data-skeleton]")).toHaveCount(0);
      await expect(page.getByText("Салом аз Душанбе")).toHaveCount(0);
    }

    // Баъди 24 соат ҳеҷ кас.
    await db.note.update({
      where: { accountId: me.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await signIn(page, friend.username);
    await page.goto("/direct");
    await expect(row(page).getByRole("listitem")).toHaveCount(1);
    await signIn(page, me.username);
    await page.goto(`/${me.username}`);
    await expect(empty).toBeVisible();

    // Block.
    await db.note.update({
      where: { accountId: me.id },
      data: { expiresAt: new Date(Date.now() + 3_600_000) },
    });
    await db.block.create({
      data: { blockerId: me.id, blockedId: friend.id },
    });
    await signIn(page, friend.username);
    await page.goto("/direct");
    await expect(row(page).getByRole("listitem")).toHaveCount(1);
  });

test("[013-R115] Close Friends, a new note replaces the old one, deleting", async ({
  page,
}) => {
  await page.setViewportSize({ width: 393, height: 852 });
  const { me, friend } = await trio();
  await signIn(page, me.username);
  await page.goto("/direct");
  await button(row(page), "Leave a note...").click();
  await dialog(page).getByLabel("Note text").fill("Танҳо наздикон");
  await dialog(page).getByLabel("Close Friends").check();
  await button(dialog(page), "Share").click();
  const mine = page.getByRole("button", { name: /^Your note:/ });
  await expect(mine).toContainText("Танҳо наздикон");

  await signIn(page, friend.username);
  await page.goto("/direct");
  await expect(row(page).getByRole("listitem")).toHaveCount(1);
  await db.closeFriend.create({
    data: { ownerId: me.id, friendId: friend.id },
  });
  await page.reload();
  await expect(row(page).getByRole("listitem")).toHaveCount(2);

  await signIn(page, me.username);
  await page.goto("/direct");
  await mine.click();
  await shot(page, "note-own");
  await button(dialog(page), "New note").click();
  await dialog(page).getByLabel("Note text").fill("Дуюм");
  await button(dialog(page), "Share").click();
  await expect(mine).toContainText("Дуюм");
  expect(await db.note.count({ where: { accountId: me.id } })).toBe(1);
  await mine.click();
  await button(dialog(page), "Delete note").click();
  await expect(button(row(page), "Leave a note...")).toBeVisible();
  expect(await db.note.count({ where: { accountId: me.id } })).toBe(0);
});
