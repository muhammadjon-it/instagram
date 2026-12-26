import { randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import { createServer, request } from "node:http";
import { pathToFileURL } from "node:url";

// Боргузории 500 МБ бо интернети суст: ҳамон ҳад дар server/src/server.js.
const REQUEST_TIMEOUT = 2 * 60 * 60 * 1000;

// Сервери веб: /api-ро ба сервери API мефиристад, боқимондаро ба Next.js медиҳад.
// Суроғаи воқеии меҳмонро худаш менависад, то онро бо сарлавҳаи қалбакӣ иваз кардан нашавад (ADR-0029).
// visitorOf: дар ҳостинг суроғаро аз паси proxy мегирад (deploy/start.mjs).
// pages: пайвастҳои зиндаи Next.js (навшавии саҳифа ҳангоми кор) ба он мераванд.
export function createWebServer({
  apiUrl,
  handlePage,
  pages = new EventEmitter(),
  visitorOf = (req) => req.socket.remoteAddress,
}) {
  const isApi = (req) => /^\/api([/?]|$)/.test(req.url);
  const server = createServer(
    { requestTimeout: REQUEST_TIMEOUT },
    (req, res) => {
      req.headers["x-forwarded-for"] = visitorOf(req);
      if (isApi(req)) sendToApi(apiUrl, req, res);
      else handlePage(req, res);
    },
  );
  server.on("upgrade", (req, socket, head) => {
    req.headers["x-forwarded-for"] = visitorOf(req);
    if (isApi(req)) connectToApi(apiUrl, req, socket, head);
    else if (!pages.emit("upgrade", req, socket, head)) socket.destroy();
  });
  return server;
}

// Канали зинда (WebSocket): баъди розигии API ду пайваст ба ҳам васл мешаванд.
function connectToApi(apiUrl, req, socket, head) {
  const { hostname, port } = new URL(apiUrl);
  const { method, headers, url: path } = req;
  const api = request({ hostname, port, method, path, headers });
  const answer = ({ statusCode, statusMessage, rawHeaders }) => {
    let text = `HTTP/1.1 ${statusCode} ${statusMessage}\r\n`;
    for (let i = 0; i < rawHeaders.length; i += 2)
      text += `${rawHeaders[i]}: ${rawHeaders[i + 1]}\r\n`;
    socket.write(`${text}\r\n`);
  };
  api.on("upgrade", (res, apiSocket, apiHead) => {
    answer(res);
    socket.write(apiHead);
    apiSocket.write(head);
    apiSocket.on("error", () => socket.destroy());
    apiSocket.on("close", () => socket.destroy());
    socket.on("close", () => apiSocket.destroy());
    socket.pipe(apiSocket).pipe(socket);
  });
  // API рад кард.
  api.on("response", (res) => {
    answer(res);
    res.on("error", () => socket.destroy());
    res.pipe(socket);
  });
  api.on("error", () => socket.destroy());
  socket.on("error", () => socket.destroy());
  socket.on("close", () => api.destroy());
  api.end();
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
        requestId: randomUUID(),
      }),
    );
  });
  // Корбар саҳифаро баст: дархост ба API низ қатъ мешавад.
  res.on("close", () => api.destroy());
  req.pipe(api);
}

export async function startWeb({ dev = false, port, apiUrl, visitorOf }) {
  process.env.NODE_ENV = dev ? "development" : "production";
  const { default: next } = await import("next");
  let handlePage;
  const pages = new EventEmitter();
  const server = createWebServer({
    apiUrl,
    visitorOf,
    handlePage: (req, res) => handlePage(req, res),
    pages,
  });
  const app = next({
    dev,
    dir: import.meta.dirname,
    port,
    httpServer: pages,
  });
  handlePage = app.getRequestHandler();
  await app.prepare();
  server.listen(port, () => console.log(`Instagram: http://localhost:${port}`));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await startWeb({
    dev: process.argv.includes("--dev"),
    port: Number(process.env.WEB_PORT || 3000),
    apiUrl: process.env.API_URL || "http://localhost:4000",
  });
