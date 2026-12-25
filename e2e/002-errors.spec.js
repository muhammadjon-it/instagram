import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { expect, test } from "@playwright/test";

const WEB = "http://localhost:3101";
const account = {
  id: "x",
  username: "madina",
  displayName: null,
  language: "en",
};

test("[002-AC26] broken server shows a message, retry opens the page", async ({
  page,
  context,
}) => {
  let broken = true;
  const api = createServer((req, res) => {
    res.writeHead(broken ? 500 : 200, { "content-type": "application/json" });
    // Лента ва навори Stories-и холӣ.
    const feed = {
      posts: [],
      stories: [],
      own: { ring: null },
      accounts: [],
      nextCursor: null,
      topCursor: null,
    };
    const body = req.url.startsWith("/api/auth/me") ? { account } : feed;
    res.end(JSON.stringify(broken ? {} : body));
  });
  await new Promise((resolve) => api.listen(4101, resolve));
  const web = spawn(process.execPath, ["client/server.mjs"], {
    env: { ...process.env, WEB_PORT: "3101", API_URL: "http://localhost:4101" },
  });
  try {
    await expect
      .poll(
        () =>
          fetch(`${WEB}/login`).then(
            (r) => r.status,
            () => 0,
          ),
        {
          timeout: 15_000,
        },
      )
      .toBe(200);
    await context.addCookies([{ name: "ig_session", value: "any", url: WEB }]);
    await page.goto(WEB);
    await expect(page.locator("p[role=alert]")).toContainText(
      "Couldn't connect",
    );
    broken = false;
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByText("@madina")).toBeVisible();
  } finally {
    web.kill();
    api.close();
    api.closeAllConnections();
  }
});

for (const [locale, lang] of [
  ["ru-RU", "ru"],
  ["de-DE", "tg"],
])
  test(`[002-AC33] first visit with ${locale} opens in ${lang}`, async ({
    browser,
  }) => {
    const context = await browser.newContext({ locale });
    const page = await context.newPage();
    await page.goto("/login");
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await context.close();
  });
