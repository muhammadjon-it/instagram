import { expect, test } from "@playwright/test";
import { signIn } from "./helpers.js";

// Протоколи Socket.IO: "40" пайваст мекунад, "40{…}" ҷавоби қабул аст.
const connect = (page) =>
  page.evaluate(
    () =>
      new Promise((resolve) => {
        const url = `ws://${location.host}/api/socket/?EIO=4&transport=websocket`;
        const socket = new WebSocket(url);
        window.live = "opening";
        socket.onopen = () => socket.send("40");
        socket.onclose = () => resolve((window.live = "closed"));
        socket.onmessage = ({ data }) => {
          if (data === "2") socket.send("3");
          if (data.startsWith("40")) resolve((window.live = "connected"));
          if (data.startsWith("44")) resolve((window.live = "refused"));
        };
      }),
  );

test("[002-AC39] Chrome: live connection closes when the user logs out", async ({
  page,
}) => {
  await page.goto("/login");
  expect(await connect(page)).toBe("refused");
  await signIn(page, "madina");
  await page.goto("/");
  // Дархости тамомнашуда баъди баромад 401 мегирад ва саҳифаро иваз мекунад.
  await page.waitForLoadState("networkidle");
  expect(await connect(page)).toBe("connected");
  const logout = await page.request.post("/api/auth/logout", { data: {} });
  expect(logout.status()).toBe(200);
  await expect.poll(() => page.evaluate(() => window.live)).toBe("closed");
});
