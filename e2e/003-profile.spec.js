import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { makeImage, makeVideo } from "../server/tests/helpers/env.js";
import { signIn } from "./helpers.js";
import { addAccount, addFollow, db, publish } from "./people.js";
import { WEB } from "./slot.js";

// Скриншотҳо барои evidence танҳо бо EVIDENCE=папка нав мешаванд.
const { EVIDENCE } = process.env;
const shot = (page, info, name) =>
  page.screenshot({
    path: EVIDENCE ? `${EVIDENCE}/${name}.png` : info.outputPath(`${name}.png`),
  });
const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
const link = (page, name) => page.getByRole("link", { name, exact: true });
const dialog = (page, name) => page.getByRole("dialog", { name });
const pick = (page, name) =>
  page.getByRole("menuitem", { name, exact: true }).click();
const visit = async (page, who, whose) => {
  await signIn(page, who.username);
  await page.goto(`/${whose.username}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    whose.username,
  );
};
const stat = (page, text) =>
  page.locator("header").getByText(text, { exact: true });
const photo = async (width = 600, height = 800) => ({
  mimeType: "image/jpeg",
  buffer: await makeImage(width, height),
});

test.use({ viewport: { width: 1280, height: 900 } });
test.afterAll(() => db.$disconnect());

test("[003-AC1] [003-AC2] owner edits name, bio, links and photo, and they stay", async ({
  page,
}, info) => {
  const me = await addAccount("edit");
  await visit(page, me, me);
  await link(page, "Edit profile").click();
  await expect(page).toHaveURL("/accounts/edit");
  const form = page.locator("main form");
  await expect(button(form, "Save")).toBeDisabled();
  await form.getByLabel("Name").fill("Алӣ Раҳимов");
  await form.getByLabel("Bio").fill("Душанбе\nАксҳо ва сафарҳо");
  await form.getByLabel("Link 1", { exact: true }).fill("javascript:alert(1)");
  await button(form, "Save").click();
  await expect(form.getByText("The link is not valid")).toBeVisible();
  await form.getByLabel("Link 1", { exact: true }).fill("example.com/me");
  await button(form, "Add link").click();
  await form.getByLabel("Link 2", { exact: true }).fill("https://github.com");
  await shot(page, info, "edit-1280");
  await button(form, "Save").click();
  await expect(page.getByText("Profile saved")).toBeVisible();
  // Форма аз ҷавоби сервер нав шуд: тағйири сабтнашуда нест.
  await expect(form.getByLabel("Link 1", { exact: true })).toHaveValue(
    /^https:\/\/example\.com\/me/,
  );
  await expect(button(form, "Save")).toBeDisabled();
  // Профил бе reload нав аст.
  await page
    .getByRole("navigation", { name: "Menu" })
    .getByRole("link", { name: "Profile" })
    .first()
    .click();
  await expect(page.locator("header").getByText("Алӣ Раҳимов")).toBeVisible();

  // Акси нав аз тугмаи худи акс.
  await button(page, "Change photo").click();
  const chooser = page.waitForEvent("filechooser");
  await pick(page, "New photo");
  await (
    await chooser
  ).setFiles({
    name: "me.jpg",
    ...(await photo(400, 400)),
  });
  await expect(page.getByText("Profile photo updated")).toBeVisible();

  await page.reload();
  const header = page.getByRole("main").locator("header");
  await expect(header.getByText("Алӣ Раҳимов")).toBeVisible();
  await expect(header.getByText("Аксҳо ва сафарҳо").first()).toBeVisible();
  // Ҳамон акс дар меню низ ҳаст, панели рост танҳо дар Home.
  await expect(page.getByRole("navigation").locator("img")).toHaveCount(1);
  await expect(page.getByRole("complementary")).toHaveCount(0);
  await expect(header.locator("img")).toHaveJSProperty("complete", true);
  expect(
    await header.locator("img").evaluate((img) => img.naturalWidth),
  ).toBeGreaterThan(0);
  await header.getByText("example.com/me and 1 more").first().click();
  await expect(
    dialog(page, "Links").getByRole("link", { name: "github.com" }),
  ).toHaveAttribute("href", "https://github.com/");
  await page.keyboard.press("Escape");

  await button(page, "Change photo").click();
  await pick(page, "Remove photo");
  await expect(header.locator("img")).toHaveCount(0);
});

test("[003-AC2] wrong photo type is explained and changes nothing", async ({
  page,
}) => {
  const me = await addAccount("photo");
  await visit(page, me, me);
  await button(page, "Change photo").click();
  const chooser = page.waitForEvent("filechooser");
  await pick(page, "New photo");
  await (
    await chooser
  ).setFiles({
    name: "a.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("x"),
  });
  await expect(
    page.getByText("This file format is not supported"),
  ).toBeVisible();
});

test("[003-AC1] grid, carousel, like, pin and reels work", async ({
  page,
}, info) => {
  test.setTimeout(60_000);
  const me = await addAccount("grid", {
    profile: { displayName: "Мадина", bio: "Аксҳо аз сафарҳо" },
  });
  const pictures = await Promise.all([photo(), photo(800, 600), photo()]);
  for (const [i, picture] of pictures.entries())
    await publish(page, me, i === 2 ? [picture, pictures[0]] : [picture], {
      caption: `пост ${i + 1}`,
    });
  const video = await makeVideo(info.outputPath(), "reel.mp4", [
    ..."-f lavfi -i testsrc=size=360x640:rate=15 -t 1 -pix_fmt yuv420p".split(
      " ",
    ),
  ]);
  await publish(
    page,
    me,
    [
      {
        mimeType: "video/mp4",
        buffer: await readFile(video),
        durationMs: 1000,
      },
    ],
    { kind: "reel" },
  );
  await visit(page, me, me);
  await expect(stat(page, "4")).toBeVisible();
  const tiles = page.getByRole("tabpanel").getByRole("listitem");
  await expect(tiles).toHaveCount(3);
  await expect(
    tiles.first().getByRole("img", { name: "Several files" }),
  ).toBeVisible();

  await tiles.first().getByRole("button").click();
  const post = dialog(page, `Post by @${me.username}`);
  // Амалҳои пост дар 006, шабака ва модал дар design.spec.js.
  await expect(post.getByText("пост 3")).toBeVisible();
  await expect(post.getByText("1/2")).toBeVisible();
  await button(post, "Next").click();
  await expect(post.getByText("2/2")).toBeVisible();
  await button(post, "Like").click();
  await expect(post.getByText("1 like")).toBeVisible();
  await expect(button(post, "Like")).toHaveAttribute("aria-pressed", "true");
  await shot(page, info, "post-1280");
  await page.keyboard.press("Escape");

  await tiles.last().getByRole("button").click();
  await button(post, "Post options").click();
  await pick(page, "Pin to profile");
  await expect(page.getByRole("menuitem")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(
    tiles.first().getByRole("img", { name: "Pinned" }),
  ).toBeVisible();
  await page.reload();
  await expect(tiles.first().locator("img").first()).toHaveAttribute(
    "alt",
    "пост 1",
  );
  await tiles.nth(1).hover();
  await expect(tiles.nth(1)).toContainText("1 like");
  await page.setViewportSize({ width: 1440, height: 900 });
  const { width, height } = await tiles.first().boundingBox();
  expect([Math.round(width), Math.round(height)]).toEqual([310, 414]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await shot(page, info, "own-1280");

  await page.getByRole("tab", { name: "Reels" }).click();
  await expect(tiles).toHaveCount(1);
  await tiles.first().getByRole("link").click();
  await expect(page).toHaveURL(/\/reels\/.+/);
  await expect
    .poll(() =>
      page
        .locator("article[data-reel] video")
        .first()
        .evaluate((v) => v.videoWidth),
    )
    .toBe(360);
  await page.goBack();
  for (const [tab, text] of [
    ["Saved", "Nothing saved yet"],
    ["Reposts", "No reposts yet"],
    ["Tagged", "No tagged photos"],
  ]) {
    await page.getByRole("tab", { name: tab }).click();
    await expect(page.getByRole("heading", { name: text })).toBeVisible();
  }
});

test("[003-AC1] share copies the link and shows a QR code", async ({
  page,
  context,
}, info) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const me = await addAccount("share");
  await visit(page, me, me);
  await button(page, "Options").click();
  await pick(page, "QR code");
  const qr = dialog(page, "QR code");
  await expect(qr.getByRole("img")).toBeVisible();
  await expect(button(qr, "Copy link")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await button(page, "Options").click();
  await pick(page, "Share profile");
  const share = dialog(page, "Share profile");
  await expect(
    share.getByRole("img", { name: `QR code of @${me.username}` }),
  ).toBeVisible();
  await shot(page, info, "share-1280");
  await button(share, "Copy link").click();
  await expect(page.getByText("Link copied")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    `${WEB}/${me.username}`,
  );
  const file = page.waitForEvent("download");
  await button(share, "Download QR").click();
  expect((await file).suggestedFilename()).toBe(`${me.username}-qr.png`);
});

test("[003-AC3] [003-AC4] follow and unfollow a public profile without posts", async ({
  page,
}) => {
  const [me, other] = [await addAccount("fan"), await addAccount("open")];
  await visit(page, me, other);
  await expect(
    page.getByRole("heading", { name: "No posts yet" }),
  ).toBeVisible();
  await button(page, "Follow").click();
  await expect(button(page, "Following")).toBeVisible();
  await expect(page.getByRole("button", { name: "1 follower" })).toBeVisible();
  await button(page, "Following").click();
  await pick(page, "Unfollow");
  await expect(button(page, "Follow")).toBeVisible();
  await expect(page.getByRole("button", { name: "0 followers" })).toBeVisible();
});

test("[003-AC8] [003-AC9] [003-AC10] [003-AC11] private profile from request to removal", async ({
  page,
  browser,
}, info) => {
  const owner = await addAccount("priv", { visibility: "PRIVATE" });
  const fan = await addAccount("fan");
  await publish(page, owner, [await photo()], { caption: "махфӣ" });
  const other = await browser.newPage({ baseURL: WEB });
  await visit(other, fan, owner);
  await expect(
    other.getByRole("heading", { name: "This account is private" }),
  ).toBeVisible();
  await expect(other.getByRole("tab")).toHaveCount(0);
  await expect(other.getByRole("button", { name: /follower/ })).toHaveCount(0);
  await shot(other, info, "private-1280");
  // Requested бо пахши дубора бозпас гирифта мешавад.
  await button(other, "Follow").click();
  await button(other, "Requested").click();
  await button(other, "Follow").click();
  await expect(button(other, "Requested")).toBeVisible();

  await visit(page, owner, owner);
  await page.getByRole("button", { name: /^Follow requests/ }).click();
  const requests = dialog(page, "Follow requests");
  await expect(requests.getByText(fan.username)).toBeVisible();
  await shot(page, info, "requests-1280");
  await button(requests, "Confirm").click();
  await expect(requests.getByText("No follow requests")).toBeVisible();
  await page.keyboard.press("Escape");

  await other.reload();
  await expect(other.getByRole("tabpanel").getByRole("listitem")).toHaveCount(
    1,
  );
  await page.getByRole("button", { name: "1 follower" }).click();
  const followers = dialog(page, "Followers");
  await button(followers, "Remove").click();
  await button(dialog(page, `Remove @${fan.username}?`), "Remove").click();
  await expect(page.getByText("No followers yet")).toBeVisible();
  await other.reload();
  await expect(button(other, "Follow")).toBeVisible();
  await expect(
    other.getByRole("heading", { name: "This account is private" }),
  ).toBeVisible();
  await other.close();
});

test("[003-AC5] [003-AC6] [003-AC7] visibility changes only after confirmation", async ({
  page,
}, info) => {
  const me = await addAccount("vis");
  const fan = await addAccount("fan");
  await visit(page, me, me);
  const lock = page.getByRole("img", { name: "Private profile" });
  const open = async () => {
    await page.goto("/settings/privacy");
    await page.getByRole("switch", { name: "Private account" }).click();
  };
  await open();
  const ask = dialog(page, "Switch to private account?");
  await button(ask, "Cancel").click();
  await expect(
    page.getByRole("switch", { name: "Private account" }),
  ).not.toBeChecked();
  await page.goto(`/${me.username}`);
  await expect(lock).toHaveCount(0);

  await open();
  await shot(page, info, "visibility-1280");
  await button(ask, "Switch to private").click();
  await expect(
    page.getByRole("switch", { name: "Private account" }),
  ).toBeChecked();
  await page.goto(`/${me.username}`);
  await expect(lock).toBeVisible();

  await addFollow(fan, me, "PENDING");
  await page.reload();
  await open();
  await button(
    dialog(page, "Switch to public account?"),
    "Switch to public",
  ).click();
  await expect(
    page.getByRole("switch", { name: "Private account" }),
  ).not.toBeChecked();
  await page.goto(`/${me.username}`);
  await expect(lock).toHaveCount(0);
  await expect(page.getByRole("button", { name: "1 follower" })).toBeVisible();
});

test("[003-AC12] block, unblock, restrict and mute", async ({
  page,
  browser,
}, info) => {
  const [me, other] = [await addAccount("me"), await addAccount("other")];
  await addFollow(me, other);
  await addFollow(other, me);
  await visit(page, me, other);
  await button(page, "Following").click();
  await pick(page, "Mute");
  const mute = dialog(page, "Mute");
  await mute.getByRole("switch", { name: "Posts" }).click();
  await expect(mute.getByRole("switch", { name: "Posts" })).toBeChecked();
  await expect(mute.getByRole("switch", { name: "Stories" })).not.toBeChecked();
  await page.keyboard.press("Escape");

  await button(page, "Options").click();
  await pick(page, "Restrict");
  await expect(page.getByText("You restricted this account")).toBeVisible();
  await button(page, "Options").click();
  await pick(page, "Unrestrict");
  await expect(page.getByText("You restricted this account")).toBeHidden();

  await button(page, "Options").click();
  await pick(page, "Block");
  const ask = dialog(page, `Block @${other.username}?`);
  await button(ask, "Cancel").click();
  await expect(button(page, "Following")).toBeVisible();
  await button(page, "Options").click();
  await pick(page, "Block");
  await button(ask, "Block").click();
  await expect(
    page.getByRole("heading", { name: "You blocked this account" }),
  ).toBeVisible();
  await shot(page, info, "blocked-1280");

  const theirs = await browser.newPage({ baseURL: WEB });
  await signIn(theirs, other.username);
  await theirs.goto(`/${me.username}`);
  await expect(theirs.getByText("This page isn't available")).toBeVisible();
  await theirs.close();

  await page.goto("/settings/privacy");
  await button(page, "Blocked accounts").click();
  await button(dialog(page, "Blocked accounts"), "Unblock").click();
  await expect(page.getByText("You haven't blocked anyone")).toBeVisible();
  await page.goto(`/${other.username}`);
  await expect(button(page, "Follow")).toBeVisible();
});

test("[003-AC16] failed action keeps the old state and can be repeated", async ({
  page,
}) => {
  const [me, other] = [await addAccount("fan"), await addAccount("open")];
  await visit(page, me, other);
  await page.route("**/api/follows", (route) => route.abort());
  await button(page, "Follow").click();
  await expect(page.getByText("Couldn't connect")).toBeVisible();
  await expect(button(page, "Follow")).toBeEnabled();
  await page.unroute("**/api/follows");
  await button(page, "Follow").click();
  await expect(button(page, "Following")).toBeVisible();

  await page.goto(`/${me.username}`);
  await page.route(`**/api/profiles/${me.id}`, (route) => route.abort());
  await link(page, "Edit profile").click();
  const form = page.locator("main form");
  await form.getByLabel("Name").fill("Ном");
  await button(form, "Save").click();
  await expect(form.getByRole("alert")).toBeVisible();
  await expect(form.getByLabel("Name")).toHaveValue("Ном");
  await page.unroute(`**/api/profiles/${me.id}`);
  await button(form, "Try again").click();
  await expect(page.getByText("Profile saved")).toBeVisible();
  await page.goto(`/${me.username}`);
  await expect(
    page.getByRole("main").getByText("Ном", { exact: true }),
  ).toBeVisible();
});

test("[003-AC17] [003-AC18] lists: search, follow back, empty and error differ", async ({
  page,
}, info) => {
  const me = await addAccount("pop");
  for (let i = 0; i < 33; i++) await addFollow(await addAccount("fan"), me);
  const star = await addAccount("star", { profile: { displayName: "Ситора" } });
  await addFollow(me, star);
  await visit(page, me, me);
  await page.getByRole("button", { name: "33 followers" }).click();
  const list = dialog(page, "Followers");
  await expect(list.getByRole("listitem")).toHaveCount(30);
  await list.getByRole("listitem").last().scrollIntoViewIfNeeded();
  await expect(list.getByRole("listitem")).toHaveCount(33);
  await shot(page, info, "followers-1280");
  await list.getByRole("searchbox").fill("no-such-person");
  await expect(list.getByText("No one found")).toBeVisible();
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "1 following" }).click();
  const following = dialog(page, "Following");
  const found = page.waitForResponse(/following\?q=/);
  await following.getByRole("searchbox").fill("ситора");
  await found;
  await button(following, "Following").click();
  await button(following, "Follow").click();
  await expect(button(following, "Following")).toBeVisible();
  await following.getByRole("link", { name: star.username }).click();
  await expect(page).toHaveURL(`/${star.username}`);
  await expect(following).toBeHidden();

  await page.route("**/followers", (route) =>
    route.fulfill({ status: 400, json: { messageKey: "errors.badRequest" } }),
  );
  await page.getByRole("button", { name: "1 follower" }).click();
  await expect(list.getByRole("alert")).toHaveText("The request is not valid");
  await expect(list.getByText("No followers yet")).toHaveCount(0);
  await page.unroute("**/followers");
  await button(list, "Try again").click();
  await expect(list.getByText(me.username)).toBeVisible();
});

test("[003-AC18] [003-AC19] profile error can be retried, unknown name is not found", async ({
  page,
}) => {
  const me = await addAccount("me");
  await signIn(page, me.username);
  const path = "**/api/profiles/by-username/*";
  await page.route(path, (route) =>
    route.fulfill({ status: 400, json: { messageKey: "errors.badRequest" } }),
  );
  await page.goto(`/${me.username}`);
  await expect(page.getByText("The request is not valid")).toBeVisible();
  await page.unroute(path);
  await button(page, "Try again").click();
  await expect(link(page, "Edit profile")).toBeVisible();
  await page.goto("/nobody_here_1");
  await expect(page.getByText("This page isn't available")).toBeVisible();
  await expect(button(page, "Follow")).toHaveCount(0);
});

for (const width of [360, 1440])
  test(`[003-AC1] profile fits ${width} px in three languages`, async ({
    page,
  }, info) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width, height: 800 });
    const me = await addAccount("a_very_long_user_na", {
      visibility: "PRIVATE",
      profile: {
        displayName: "Муҳаммадраҳими Абдураҳмонзода",
        bio: "Аксҳо ва видеоҳо аз сафарҳо дар саросари Тоҷикистон",
        links: ["https://example.com/a-long-address-for-the-profile-page"],
      },
    });
    const fan = await addAccount("fan");
    await addFollow(fan, me);
    for (let i = 0; i < 24; i++) await addFollow(await addAccount("f"), me);
    await addFollow(await addAccount("ask"), me, "PENDING");
    await publish(page, me, [await photo()], { caption: "салом" });
    for (const locale of ["tg", "ru", "en"]) {
      await db.profile.updateMany({
        where: { accountId: { in: [me.id, fan.id] } },
        data: { language: locale },
      });
      for (const who of [me, fan]) {
        await visit(page, who, me);
        await expect(page.getByRole("tabpanel")).toBeVisible();
        const bad = await page.evaluate(() => ({
          wide: document.documentElement.scrollWidth - innerWidth,
          cut: [...document.querySelectorAll("main :is(h1,p,a,button)")]
            .filter(
              (el) =>
                el.checkVisibility() && el.scrollWidth > el.clientWidth + 1,
            )
            .map((el) => el.textContent),
        }));
        expect(bad, `${locale} ${who.username}`).toEqual({ wide: 0, cut: [] });
        const side = who === me ? "own" : "fan";
        if (locale === "tg") await shot(page, info, `${side}-${width}`);
      }
    }
  });
