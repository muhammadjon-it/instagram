// Як хидмат дар Render: сервери API дар дохил (порти 4000) ва сервери веб дар порти берунӣ.
// API-ро аз берун дидан мумкин нест, пас қоидаи суроғаи меҳмон (ADR-0029) мемонад.
import { spawn } from "node:child_process";

const API_PORT = "4000";
const { env } = process;
const port = Number(env.PORT || 3000);
const appOrigin = env.APP_ORIGIN || env.RENDER_EXTERNAL_URL;
if (!appOrigin) throw new Error("APP_ORIGIN лозим аст");

const api = spawn(
  process.execPath,
  ["--max-old-space-size=192", "server/src/server.js"],
  {
    stdio: "inherit",
    env: {
      ...env,
      NODE_ENV: "production",
      FILE_STORE: env.FILE_STORE || "database",
      PORT: API_PORT,
      APP_ORIGIN: appOrigin,
    },
  },
);
// Яке афтод: ҳама қатъ мешавад, Render хидматро аз нав сар мекунад.
api.on("exit", (code) => process.exit(code || 1));
for (const signal of ["SIGTERM", "SIGINT"])
  process.on(signal, () => {
    api.kill(signal);
    process.exit(0);
  });

const { startWeb } = await import("../client/server.mjs");
await startWeb({
  port,
  apiUrl: `http://127.0.0.1:${API_PORT}`,
  // Дар назди Render Cloudflare меистад ва суроғаи меҳмонро худаш менависад, меҳмон онро сохта наметавонад.
  visitorOf: (req) =>
    (env.RENDER && req.headers["cf-connecting-ip"]) || req.socket.remoteAddress,
});
