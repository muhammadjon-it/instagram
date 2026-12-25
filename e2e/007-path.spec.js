import { expect, test } from "@playwright/test";
import { signIn } from "./helpers.js";
import { addAccount, db, publish } from "./people.js";
import { button, cards, photo } from "./posts.js";

test.use({ viewport: { width: 1280, height: 900 } });
test.afterAll(() => db.$disconnect());

// «Тайёр аст, вақте»: лайки Мадина ба Алӣ огоҳинома медиҳад, ҷустуҷӯ ҳисоби басташударо нишон намедиҳад.
test("[007-AC1] [007-AC13] [007-AC27] a like tells the author; a blocked account is not found", async ({
  page,
}) => {
  const ali = await addAccount("ali_path");
  const madina = await addAccount("madina_path");
  const postId = await publish(page, ali, [await photo()], { caption: "Кӯҳ" });
  await signIn(page, madina.username);
  await page.goto(`/p/${postId}`);
  await button(cards(page).first(), "Like").click();
  await expect(button(cards(page).first(), "1 like")).toBeVisible();
  await expect
    .poll(() => db.notification.count({ where: { recipientId: ali.id } }))
    .toBe(1);

  await signIn(page, ali.username);
  await page.goto("/explore");
  await expect(page.getByText("unread: 1").first()).toBeAttached();
  const find = async () => {
    await page.goto("/explore");
    await page.getByRole("searchbox").fill(madina.username);
  };
  await find();
  await expect(
    page.locator("main").getByRole("link", { name: madina.username }),
  ).toBeVisible();
  const res = await page.request.patch(
    `/api/profiles/${madina.id}/restriction`,
    { data: { blocked: true } },
  );
  expect(res.status()).toBe(200);
  await find();
  await expect(page.getByText("Nothing found")).toBeVisible();
  await expect(page.getByText(/unread: /)).toHaveCount(0);
});
