import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer, request } from "node:http";
import { authenticate } from "../../src/middleware/auth.js";
import { hashPassword } from "../../src/services/password.js";
import { createWebServer } from "../../../client/server.mjs";
import { startStack } from "../helpers/env.js";

const listen = (server) =>
  new Promise((resolve) =>
    server.listen(0, "127.0.0.1", () =>
      resolve(`http://127.0.0.1:${server.address().port}`),
    ),
  );
const close = (server) => {
  server.close();
  server.closeAllConnections();
};
// Ба ҷойи Next.js: суроғаи меҳмонро бармегардонад.
const page = (req, res) =>
  res.end(`page ${req.url} ${req.headers["x-forwarded-for"]}`);

let s;
let web;
let base;
before(async () => {
  s = await startStack({ authenticate });
  await s.db.account.create({
    data: {
      username: "ali",
      email: "ali@example.test",
      passwordHash: await hashPassword("gulu-bulbul"),
      profile: { create: {} },
    },
  });
  web = createWebServer({ apiUrl: s.base, handlePage: page });
  base = await listen(web);
});
after(async () => {
  close(web);
  await s.close();
});

const login = (password, headers = {}) =>
  fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify({ username: "ali", password }),
  });

test("[002-AC12] forged address does not escape the block", async () => {
  const statuses = [];
  for (let i = 1; i <= 6; i += 1) {
    const res = await login("wrong-one", { "x-forwarded-for": `9.9.9.${i}` });
    statuses.push(res.status);
  }
  assert.deepEqual(statuses, [401, 401, 401, 401, 429, 429]);
  await s.db.loginThrottle.deleteMany();
});

test("[002-AC10] login, cookie and me work through the web server", async () => {
  const res = await login("gulu-bulbul");
  assert.equal(res.status, 200);
  const [cookie] = res.headers.getSetCookie();
  const me = await fetch(`${base}/api/auth/me`, {
    headers: { cookie: cookie.split(";")[0] },
  });
  assert.equal((await me.json()).account.username, "ali");
});

test("[002-AC40] foreign Origin is still seen by the API", async () => {
  const res = await login("gulu-bulbul", { origin: "https://evil.test" });
  assert.equal(res.status, 403);
});

test("[002-AC1] other addresses go to the pages with the real address", async () => {
  for (const path of ["/", "/login?a=1", "/apixyz"]) {
    const res = await fetch(base + path, {
      headers: { "x-forwarded-for": "9.9.9.9" },
    });
    assert.equal(await res.text(), `page ${path} 127.0.0.1`);
  }
});

test("[002-AC26] stopped API gives a clear 503 and the web server stays", async (t) => {
  const dead = createServer();
  const apiUrl = await listen(dead);
  close(dead);
  const server = createWebServer({ apiUrl, handlePage: page });
  t.after(() => close(server));
  const url = await listen(server);
  const res = await fetch(`${url}/api/auth/me`);
  assert.equal(res.status, 503);
  const body = await res.json();
  assert.equal(body.code, "API_UNAVAILABLE");
  assert.equal(body.messageKey, "errors.apiUnavailable");
  assert.match(body.requestId, /^[0-9a-f-]{36}$/);
  assert.equal((await fetch(`${url}/login`)).status, 200);
});

test("[002-AC14] refused upload gets its answer before the file ends", async () => {
  const status = await new Promise((resolve, reject) => {
    const req = request(`${base}/api/uploads/x/content`, { method: "PUT" });
    req.on("response", (res) => {
      resolve(res.statusCode);
      req.destroy();
    });
    req.on("error", reject);
    req.write(Buffer.alloc(100_000));
  });
  assert.equal(status, 401);
});

test("[002-AC26] closed browser also stops the request to the API", async (t) => {
  let closed;
  const stopped = new Promise((resolve) => (closed = resolve));
  let arrived;
  const started = new Promise((resolve) => (arrived = resolve));
  const slow = createServer((req, res) => {
    arrived();
    res.on("close", closed);
  });
  const server = createWebServer({
    apiUrl: await listen(slow),
    handlePage: page,
  });
  t.after(() => [slow, server].forEach(close));
  const browser = new AbortController();
  const pending = fetch(`${await listen(server)}/api/slow`, {
    signal: browser.signal,
  });
  await started;
  browser.abort();
  await assert.rejects(pending);
  await stopped;
});
