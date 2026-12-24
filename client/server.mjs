import { createServer, request } from "node:http";
import { pathToFileURL } from "node:url";

// Сервери веб: /api-ро ба сервери API мефиристад, боқимондаро ба Next.js медиҳад.
// Суроғаи воқеии меҳмонро худаш менависад, то онро бо сарлавҳаи қалбакӣ иваз кардан нашавад (ADR-0029).
export function createWebServer({ apiUrl, handlePage }) {
  return createServer((req, res) => {
    req.headers["x-forwarded-for"] = req.socket.remoteAddress;
    if (/^\/api([/?]|$)/.test(req.url)) sendToApi(apiUrl, req, res);
    else handlePage(req, res);
  });
}

function sendToApi(apiUrl, req, res) {
  const { hostname, port } = new URL(apiUrl);
  const { method, headers, url: path } = req;
  const api = request({ hostname, port, method, path, headers });
  api.on("response", (answer) => {
    res.writeHead(answer.statusCode, answer.headers);
    answer.on("error", () => res.destroy());
    answer.pipe(res);
  });
  api.on("error", () => {
    if (res.headersSent) return;
    res.writeHead(503, { "content-type": "application/json; charset=utf-8" });
    res.end(
      JSON.stringify({
        code: "API_UNAVAILABLE",
        messageKey: "errors.apiUnavailable",
      }),
    );
  });
  // Корбар саҳифаро баст: дархост ба API низ қатъ мешавад.
  res.on("close", () => api.destroy());
  req.pipe(api);
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const dev = process.argv.includes("--dev");
  process.env.NODE_ENV = dev ? "development" : "production";
  const port = Number(process.env.WEB_PORT || 3000);
  const { default: next } = await import("next");
  let handlePage;
  const server = createWebServer({
    apiUrl: process.env.API_URL || "http://localhost:4000",
    handlePage: (req, res) => handlePage(req, res),
  });
  const app = next({
    dev,
    dir: import.meta.dirname,
    port,
    httpServer: server,
  });
  handlePage = app.getRequestHandler();
  await app.prepare();
  server.listen(port, () => console.log(`Instagram: http://localhost:${port}`));
}
