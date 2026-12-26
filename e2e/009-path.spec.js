import { expect, test } from "@playwright/test";
import { bubble, close, db, field, log, shot } from "./chats.js";
import { signIn } from "./helpers.js";
import { addAccount, addFollow, publish } from "./people.js";
import { button, photo } from "./posts.js";

test.afterAll(() => db.$disconnect());

test("[009-AC35] [009-AC26] the path of Madina and Ali: request, answer, share, unfollow", async ({
  browser,
}) => {
  test.setTimeout(60_000);
  const madina = await addAccount("madina", {
    profile: { displayName: "Мадина" },
  });
  const ali = await addAccount("ali", { profile: { displayName: "Алӣ" } });
  const [her, his] = await Promise.all(
    [madina, ali].map(async (account) => {
      const page = await (await browser.newContext()).newPage();
      await signIn(page, account.username);
      return page;
    }),
  );
  // Мадина аз профили Алӣ менависад, ӯ обунаи Мадина нест: дархост.
  await her.goto(`/${ali.username}`);
  await button(her, "Message").click();
  await field(her).fill("Салом, Алӣ!");
  await field(her).press("Enter");
  await expect(log(her).locator("[data-status]")).toHaveText("Sent");
  await his.goto("/direct/requests");
  await his.getByRole("link", { name: /Мадина/ }).click();
  await button(his, "Accept").click();
  await field(his).fill("Салом!");
  await field(his).press("Enter");
  await expect(bubble(her, "Салом!")).toBeVisible();
  await expect(log(her).locator("[data-status]")).toHaveText("Seen");
  const url = her.url();

  // Пости Private-и Алӣ барои обуначӣ кушода аст, баъди Unfollow не.
  const post = await publish(his, ali, [await photo()], {
    caption: "Танҳо барои дӯстон",
  });
  await db.account.update({
    where: { id: ali.id },
    data: { visibility: "PRIVATE" },
  });
  await addFollow(madina, ali);
  await his.goto(`/p/${post}`);
  await button(his, "Share").click();
  const panel = his.getByRole("dialog", { name: "Share" });
  await panel.getByRole("button", { name: madina.username }).click();
  await button(panel, "Send").click();
  await expect(his.getByText("Sent", { exact: true })).toBeVisible();
  await expect(log(her).getByText("Танҳо барои дӯстон")).toBeVisible();
  await shot(her, "009-AC35-path");
  await db.follow.deleteMany({
    where: { followerId: madina.id, followingId: ali.id },
  });
  await her.goto(url);
  await expect(log(her).getByText("Post unavailable")).toBeVisible();
  await expect(log(her).getByText("Танҳо барои дӯстон")).toHaveCount(0);
  await close(her, his);
});
