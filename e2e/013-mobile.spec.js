// Намуди телефон (R-031, R-122): андозаҳо, имову ишора, тугмаи бозгашт. Сурат: EVIDENCE=1 → design/check/mobile/.
import { expect, test } from "@playwright/test";
import { signIn } from "./helpers.js";
import { addAccount, addFollow, db, publish } from "./people.js";
import { button, fill, photo, video } from "./posts.js";
import { addStory, viewer } from "./stories.js";

test.use({ viewport: { width: 393, height: 852 }, hasTouch: true });
test.afterAll(() => db.$disconnect());
// Баъди сохтани экран ин сатрро бардоред.
test.fixme(
  true,
  "013: намуди нави телефон (PhoneShell, PhoneBar) ҳанӯз сохта нашудааст",
);

const shot = (page, name) =>
  process.env.EVIDENCE &&
  page.screenshot({ path: `design/check/mobile/${name}.png` });
const nav = (page) =>
  page.getByRole("navigation").filter({ visible: true }).last();
const box = async (locator) => {
  const { x, y, width, height } = await locator.boundingBox();
  return { x, y, width, height, right: x + width, bottom: y + height };
};
const round = (value) => Math.round(value * 10) / 10;
const sheet = (page) => page.getByRole("dialog");
const depth = (page) => page.evaluate(() => Number(history.state?.panels ?? 0));

// Ангушти воқеӣ: аз from ба to.
async function finger(page, from, to, steps = 8) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type, touchPoints) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  await send("touchStart", [from]);
  for (let i = 1; i <= steps; i += 1) {
    await send("touchMove", [
      {
        x: from.x + ((to.x - from.x) * i) / steps,
        y: from.y + ((to.y - from.y) * i) / steps,
      },
    ]);
    await page.waitForTimeout(16);
  }
  await send("touchEnd", []);
}

async function profile(page, { username = "owner", fans = 1, ...data } = {}) {
  const me = await addAccount(username, data);
  for (let i = 0; i < fans; i += 1)
    await addFollow(await addAccount("fan"), me);
  return me;
}

const WORDS = {
  tg: { edit: "Таҳрир", more: "Бештар" },
  ru: { edit: "Редактировать", share: "Поделиться профилем", more: "Ещё" },
  en: { edit: "Edit", share: "Share profile", more: "More" },
};

for (const width of [360, 393])
  for (const theme of ["LIGHT", "DARK"])
    test(`[013-R031] [013-R122] ${width}px ${theme}: sizes in three languages`, async ({
      page,
    }) => {
      test.setTimeout(90_000);
      await page.setViewportSize({ width, height: 852 });
      const me = await profile(page, {
        fans: 5,
        profile: { theme, displayName: "Муҳаммадҷон", bio: "Душанбе" },
      });
      const sample = await publish(page, me, [await photo()], {});
      await fill(me, sample, 4);
      await publish(page, me, [await video()], { kind: "reel" });
      await db.note.create({
        data: {
          accountId: me.id,
          body: "Имрӯз дар кӯҳҳо, фардо дар хона, пагоҳ дар роҳ боз",
          audience: "FRIENDS",
          expiresAt: new Date(Date.now() + 3_600_000),
        },
      });
      for (const language of ["tg", "ru", "en"]) {
        await db.profile.update({
          where: { accountId: me.id },
          data: { language },
        });
        await signIn(page, me.username);
        await page.goto(`/${me.username}`);
        await expect(page.getByRole("tabpanel").locator("img")).toHaveCount(5);
        const at = `${language}-${theme.toLowerCase()}-${width}`;

        // 1. Панели поён.
        const bar = await box(nav(page));
        expect([bar.x, width - bar.right, bar.height]).toEqual([16, 16, 56]);
        expect(852 - bar.bottom).toBe(16);
        const links = nav(page).getByRole("link");
        await expect(links).toHaveCount(5);
        expect(
          await links.evaluateAll((all) =>
            all.map((a) => a.getAttribute("href")),
          ),
        ).toEqual(["/", "/reels", "/direct", "/explore", `/${me.username}`]);
        const capsule = nav(page).locator("[data-capsule]");
        await expect(capsule).toHaveCount(1);
        const pill = await box(capsule);
        expect([round(pill.width), pill.height]).toEqual([69, 40]);
        expect(pill.right).toBeLessThanOrEqual(bar.right);

        // 2. Сари саҳифа: «+», ном, «☰».
        const head = page.getByRole("banner").filter({ visible: true });
        const [plus, name, more] = [
          await box(head.getByRole("button").first()),
          await box(head.getByRole("heading")),
          await box(head.getByRole("button").last()),
        ];
        expect(plus.x).toBeLessThan(16);
        expect(more.right).toBeGreaterThan(width - 16);
        expect(Math.abs(name.x + name.width / 2 - width / 2)).toBeLessThan(2);

        // 3. Профил.
        const header = page.locator("main header").last();
        const avatar = await box(header.locator("div.relative > *").first());
        expect([avatar.width, avatar.height]).toEqual([84, 84]);
        const actions = header.locator("a[href='/accounts/edit']");
        const [edit, share] = [
          await box(actions),
          await box(
            actions.locator(
              "xpath=following-sibling::*[not(contains(@class,'max-md:hidden'))][1]",
            ),
          ),
        ];
        expect([edit.height, share.height]).toEqual([32, 32]);
        expect(round(share.x - edit.right)).toBe(6);
        expect(round(edit.width)).toBe(round(share.width));
        await expect(actions).toHaveCSS("border-radius", "8px");
        await expect(actions).toContainText(WORDS[language].edit);
        const bubble = header.locator("[data-note]");
        expect((await box(bubble)).height).toBe(41);

        // Табҳо: бе мавод танҳо Posts ва Reels.
        const tabs = page.getByRole("tab");
        await expect(tabs).toHaveCount(2);
        const [first, second] = [
          await box(tabs.first()),
          await box(tabs.last()),
        ];
        expect([round(first.width), round(second.width)]).toEqual([
          width / 2,
          width / 2,
        ]);

        // Тӯр.
        const tiles = page.getByRole("tabpanel").locator("li");
        const [a, b, c, d] = await Promise.all(
          [0, 1, 2, 3].map((i) => box(tiles.nth(i))),
        );
        expect(a.x).toBe(0);
        expect(round(c.right)).toBe(width);
        expect(round(b.x - a.right)).toBe(2);
        expect(round(d.y - a.bottom)).toBe(2);
        expect(a.width / a.height).toBeCloseTo(3 / 4, 2);
        const views = await box(tiles.first().locator("[data-views]"));
        expect(views.x - a.x).toBeLessThan(10);
        expect(a.bottom - views.bottom).toBeLessThan(10);

        // Чизе набурида ва аз экран берун нест.
        expect(
          await page.evaluate(() => ({
            wide: document.documentElement.scrollWidth - innerWidth,
            cut: [...document.querySelectorAll("main :is(h1,p,a,button,li)")]
              .filter(
                (e) =>
                  e.checkVisibility() &&
                  !e.matches("[data-note]") &&
                  e.scrollWidth > e.clientWidth + 1 &&
                  getComputedStyle(e).display !== "inline",
              )
              .map((e) => e.textContent),
          })),
        ).toEqual({ wide: 0, cut: [] });
        await shot(page, `profile-${at}`);

        // Охири саҳифа болои панел меистад.
        await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
        const last = await box(tiles.last());
        expect(last.bottom).toBeLessThanOrEqual(bar.y);

        for (const [path, label] of [
          ["/", "home"],
          ["/direct", "direct"],
          ["/settings", "settings"],
        ]) {
          await page.goto(path);
          await expect(page.locator("main [data-skeleton]")).toHaveCount(0);
          await expect(nav(page)).toBeVisible();
          expect(
            await page.evaluate(
              () => document.documentElement.scrollWidth - innerWidth,
            ),
          ).toBe(0);
          await shot(page, `${label}-${at}`);
        }
      }
    });

test("[013-R122] Russian plural forms of the counters", async ({ page }) => {
  const me = await profile(page, { fans: 0, profile: { language: "ru" } });
  const sample = await publish(page, me, [await photo()], {});
  const words = page.locator("main header").last();
  for (const [count, word] of [
    [1, "публикация"],
    [3, "публикации"],
    [5, "публикаций"],
  ]) {
    const now = await db.post.count({ where: { authorId: me.id } });
    if (count > now) await fill(me, sample, count - now);
    await page.goto(`/${me.username}`);
    await expect(words).toContainText(new RegExp(`${count}\\s*${word}`));
  }
});

test("[013-R031] Home bar: Create, logo, notifications; the badge; the bar hides in Create", async ({
  page,
}) => {
  const me = await profile(page);
  await signIn(page, me.username);
  await page.route("**/api/auth/me", async (route) => {
    const response = await route.fetch();
    const json = {
      ...(await response.json()),
      unread: { messages: 3, notifications: 0 },
    };
    await route.fulfill({ response, json });
  });
  await page.goto("/");
  const head = page.getByRole("banner").filter({ visible: true });
  const [plus, logo, heart] = [
    await box(button(head, "Create")),
    await box(head.getByRole("link", { name: "Instagram" })),
    await box(head.getByRole("link", { name: /Notifications/ })),
  ];
  expect(plus.x).toBeLessThan(16);
  expect(logo.x + logo.width / 2).toBeCloseTo(393 / 2, 0);
  expect(heart.right).toBeGreaterThan(377);
  for (const { width, height } of [plus, logo, heart])
    expect(Math.min(width, height)).toBeGreaterThanOrEqual(44);
  await expect(
    nav(page).getByRole("link", { name: "Messages" }),
  ).toHaveAccessibleName(/unread: 3/);
  await button(head, "Create").click();
  await page.getByRole("menuitem", { name: "Post", exact: true }).click();
  const create = await box(sheet(page));
  expect([create.x, create.y, create.width, create.height]).toEqual([
    0, 0, 393, 852,
  ]);
  await expect(page.locator("nav:visible")).toHaveCount(0);
  await shot(page, "create");
  await page.goBack();
  await expect(sheet(page)).toHaveCount(0);
  await expect(page).toHaveURL("/");
  await expect(nav(page)).toBeVisible();
});

test("[013-R031] Back closes the panels one by one, a drag closes a sheet, the page stays", async ({
  page,
}) => {
  const me = await profile(page);
  const id = await publish(page, me, [await photo()], { caption: "салом" });
  await page.goto("/settings");
  await page.goto(`/p/${id}`);
  const article = page.getByRole("article");
  await button(article, "Comments").click();
  await expect(sheet(page)).toBeVisible();
  await expect.poll(() => depth(page)).toBe(1);
  await shot(page, "comments");
  await page.goBack();
  await expect(sheet(page)).toHaveCount(0);
  await expect(page).toHaveURL(`/p/${id}`);

  // Кашидан ба поён; таърих низ тоза мешавад.
  await button(article, "Comments").click();
  await expect.poll(() => depth(page)).toBe(1);
  const { y } = await box(sheet(page));
  await finger(page, { x: 196, y: y + 20 }, { x: 196, y: y + 320 });
  await expect(sheet(page)).toHaveCount(0);
  await expect.poll(() => depth(page)).toBe(0);
  // Кашидани кӯтоҳ ва оҳиста намепӯшад.
  await button(article, "Post options").click();
  await expect(page.getByRole("menuitem").first()).toBeVisible();
  await shot(page, "options");
  const menu = page.getByRole("menu").or(sheet(page)).first();
  await expect.poll(async () => Math.round((await box(menu)).bottom)).toBe(852);
  await page.goBack();
  await expect(page.getByRole("menuitem")).toHaveCount(0);
  await expect(page).toHaveURL(`/p/${id}`);
  await page.goBack();
  await expect(page).toHaveURL("/settings");
});

test("[013-R122] a post from the grid is a page; Back returns to the same place and tab", async ({
  page,
}) => {
  const me = await profile(page);
  const sample = await publish(page, me, [await photo()], {});
  await fill(me, sample, 29);
  await page.goto(`/${me.username}`);
  const tiles = page.getByRole("tabpanel").locator("li");
  await expect(tiles.nth(20)).toBeAttached();
  await page.evaluate(() => scrollTo(0, 900));
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(900);
  await page.touchscreen.tap(60, 400);
  await expect(page).toHaveURL(/\/p\//);
  await expect(page.getByRole("article")).toBeVisible();
  await shot(page, "post");
  await page
    .getByRole("banner")
    .filter({ visible: true })
    .getByRole("button", { name: "Back" })
    .click();
  await expect(page).toHaveURL(`/${me.username}`);
  await expect.poll(() => page.evaluate(() => Math.round(scrollY))).toBe(900);
});

test("[013-R122] swipe changes tabs; Reposts appears with content; Reels open full screen; views only for the owner", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const me = await profile(page);
  const other = await addAccount("writer");
  const post = await publish(page, other, [await photo()], {});
  const reels = [];
  for (let i = 0; i < 2; i += 1)
    reels.push(await publish(page, me, [await video()], { kind: "reel" }));
  await db.repost.create({ data: { accountId: me.id, postId: post } });
  await db.reel.updateMany({
    where: { authorId: me.id },
    data: { viewCount: 7 },
  });
  await page.goto(`/${me.username}`);
  const tabs = page.getByRole("tab");
  await expect(tabs).toHaveCount(3);
  await expect(tabs.nth(0)).toHaveAttribute("aria-selected", "true");
  const panel = await box(page.getByRole("tabpanel"));
  const y = Math.min(panel.y + 60, 700);
  await finger(page, { x: 330, y }, { x: 60, y });
  await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("[data-views]").first()).toContainText("7");
  await finger(page, { x: 60, y }, { x: 330, y });
  await expect(tabs.nth(0)).toHaveAttribute("aria-selected", "true");
  await tabs.nth(1).click();
  await shot(page, "reels-tab");

  await page.getByRole("tabpanel").locator("li button").first().click();
  const full = await box(sheet(page));
  expect([full.x, full.y, full.width, full.height]).toEqual([0, 0, 393, 852]);
  await expect(page.locator("[data-now] video")).toHaveJSProperty(
    "paused",
    false,
  );
  await shot(page, "reel");
  const before = await page.locator("[data-now]").getAttribute("data-now");
  expect(before).toBe("true");
  await finger(page, { x: 196, y: 650 }, { x: 196, y: 150 });
  await expect
    .poll(() => page.locator("[data-reels]").evaluate((e) => e.scrollTop))
    .toBe(852);
  await page.goBack();
  await expect(sheet(page)).toHaveCount(0);
  await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");

  const guest = await addAccount("guest");
  await signIn(page, guest.username);
  const answers = [];
  page.on("response", async (res) => {
    if (/\/(posts|reels)\?/.test(res.url())) answers.push(await res.text());
  });
  await page.goto(`/${me.username}`);
  await tabs.nth(1).click();
  await expect(page.getByRole("tabpanel").locator("li")).toHaveCount(2);
  await expect(page.locator("[data-views]")).toHaveCount(0);
  expect(answers.length).toBeGreaterThan(0);
  expect(answers.join()).not.toContain("viewCount");
  await page.getByRole("tabpanel").locator("li button").first().click();
  await expect
    .poll(async () => {
      const { _sum } = await db.reel.aggregate({
        where: { authorId: me.id },
        _sum: { viewCount: true },
      });
      return _sum.viewCount;
    })
    .toBeGreaterThan(14);
  expect(reels).toHaveLength(2);
});

test("[013-R031] Stories: full screen without the bar, sideways to the next account, down to close", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const [first, second, me] = [
    await addAccount("one"),
    await addAccount("two"),
    await addAccount("reader"),
  ];
  for (const author of [first, second]) {
    await addFollow(me, author);
    await addStory(page, author);
  }
  await signIn(page, me.username);
  await page.goto("/");
  await page
    .getByRole("region", { name: "Stories" })
    .getByRole("button", { name: /^Story by/ })
    .first()
    .click();
  const story = viewer(page);
  await expect(story).toBeVisible();
  const full = await box(story);
  expect([full.x, full.y, full.width, full.height]).toEqual([0, 0, 393, 852]);
  await expect(page.locator("nav:visible")).toHaveCount(0);
  await shot(page, "story");
  const who = () => story.getByRole("link").first().getAttribute("href");
  const start = await who();
  await finger(page, { x: 330, y: 400 }, { x: 60, y: 400 });
  await expect.poll(who).not.toBe(start);
  await finger(page, { x: 196, y: 300 }, { x: 196, y: 650 });
  await expect(story).toHaveCount(0);
  await expect(page).toHaveURL("/");
  await expect(nav(page)).toBeVisible();
});

test("[013-R031] fields are 16px and touch targets at least 44px", async ({
  page,
}) => {
  const me = await profile(page);
  const id = await publish(page, me, [await photo()], {});
  for (const path of [
    "/",
    `/${me.username}`,
    `/p/${id}`,
    "/direct",
    "/explore",
    "/settings",
    "/accounts/edit",
    "/saved",
    "/notifications",
  ]) {
    await page.goto(path);
    await expect(page.locator("[data-skeleton]")).toHaveCount(0);
    const bad = await page.evaluate(() => {
      const area = (e) => {
        const r = e.getBoundingClientRect();
        const b = getComputedStyle(e, "::before");
        const grow = (a) =>
          b.content !== "none" && b.position === "absolute"
            ? -2 * Math.min(0, parseFloat(b[a]) || 0)
            : 0;
        return [r.width + grow("left"), r.height + grow("top")];
      };
      const seen = (e) => e.checkVisibility() && !e.closest(".sr-only");
      return {
        fields: [...document.querySelectorAll("input, textarea, select")]
          .filter(
            (e) =>
              seen(e) &&
              !/radio|checkbox|file|range/.test(e.type) &&
              parseFloat(getComputedStyle(e).fontSize) < 16,
          )
          .map((e) => e.outerHTML.slice(0, 120)),
        small: [...document.querySelectorAll("button, a[href], [role=tab]")]
          .filter((e) => {
            if (!seen(e) || getComputedStyle(e).display === "inline")
              return false;
            const [w, h] = area(e);
            return w < 43.5 || h < 43.5;
          })
          .map(
            (e) =>
              `${e.getAttribute("aria-label") ?? e.textContent} ${area(e).map(Math.round)}`,
          ),
      };
    });
    expect.soft(bad, path).toEqual({ fields: [], small: [] });
  }
});
