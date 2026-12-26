import { defineConfig } from "@playwright/test";

import { API, API_PORT, OUTPUT, WEB, WEB_PORT } from "./e2e/slot.js";

// Пеш аз ин: npm run build:client. Санҷиш база ва портҳои худро дорад ва ба кори шумо халал намерасонад.
export default defineConfig({
  testDir: "e2e",
  outputDir: OUTPUT,
  workers: 1,
  timeout: 20_000,
  use: { baseURL: WEB, channel: "chrome", locale: "en-US" },
  webServer: [
    {
      command: "node --env-file-if-exists=.env e2e/api.js",
      url: `${API}/health`,
      env: {
        PORT: String(API_PORT),
        APP_ORIGIN: WEB,
        // Санҷишҳо ба хизмати тарҷумаи воқеӣ намераванд (017).
        TRANSLATE_URL: "off",
      },
    },
    {
      command: "node client/server.mjs",
      url: `${WEB}/login`,
      env: { WEB_PORT: String(WEB_PORT), API_URL: API },
    },
  ],
});
