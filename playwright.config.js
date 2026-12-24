import { defineConfig } from "@playwright/test";

const WEB = "http://localhost:3100";
const API = "http://localhost:4100";

// Пеш аз ин: npm run build:client. Санҷиш база ва портҳои худро дорад ва ба кори шумо халал намерасонад.
export default defineConfig({
  testDir: "e2e",
  workers: 1,
  timeout: 20_000,
  use: { baseURL: WEB, channel: "chrome", locale: "en-US" },
  webServer: [
    {
      command: "node --env-file-if-exists=.env e2e/api.js",
      url: `${API}/health`,
      env: { PORT: "4100", APP_ORIGIN: WEB },
    },
    {
      command: "node client/server.mjs",
      url: `${WEB}/login`,
      env: { WEB_PORT: "3100", API_URL: API },
    },
  ],
});
