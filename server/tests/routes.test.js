import test from "node:test";
import assert from "node:assert/strict";
import { Router } from "express";
import { createApp } from "../src/app.js";
import { request } from "./helpers/request.js";
import { AppError } from "../src/utils/errors.js";
import { handle } from "../src/middleware/handle.js";
import { readJson } from "../src/middleware/readJson.js";

const db = {};
function app(...list) {
  const routes = Router();
  routes.use(readJson);
  for (const { method, path, handler } of list)
    routes[method.toLowerCase()](path.replace("/api", ""), handle(handler));
  return createApp({ db, routes, logger: { error() {} } });
}

test("[001-AC2] controller route receives params, query and body", async () => {
  const handler = async ({ params, query, body }) => ({
    statusCode: 201,
    body: { ...params, ...query, ...body },
  });
  const result = await request(
    app({ method: "POST", path: "/api/demo/:id", handler }),
    "POST",
    "/api/demo/a%20b?q=1",
    { x: 2 },
  );
  assert.equal(result.statusCode, 201);
  assert.deepEqual(result.body, { id: "a b", q: "1", x: 2 });
});

test("[001-AC11] controller AppError keeps its status and code", async () => {
  const handler = async () => {
    throw new AppError(403, "FORBIDDEN", "errors.forbidden");
  };
  const result = await request(
    app({ method: "GET", path: "/api/demo", handler }),
    "GET",
    "/api/demo",
  );
  assert.equal(result.statusCode, 403);
  assert.equal(result.body.code, "FORBIDDEN");
});

test("[001-AC10] unexpected controller error does not leak its message", async () => {
  const handler = async () => {
    throw new Error("secret detail");
  };
  const result = await request(
    app({ method: "GET", path: "/api/demo", handler }),
    "GET",
    "/api/demo",
  );
  assert.equal(result.statusCode, 500);
  assert.ok(!JSON.stringify(result.body).includes("secret"));
});

test("[001-AC11] first matching route wins and a repeated query key stays a string", async () => {
  const demo = app(
    {
      method: "GET",
      path: "/api/demo/me",
      handler: async ({ query }) => ({
        statusCode: 200,
        body: { route: "me", ...query },
      }),
    },
    {
      method: "GET",
      path: "/api/demo/:id",
      handler: async () => ({ statusCode: 200, body: { route: "id" } }),
    },
  );
  assert.deepEqual((await request(demo, "GET", "/api/demo/me?q=1&q=2")).body, {
    route: "me",
    q: "2",
  });
  assert.deepEqual((await request(demo, "GET", "/api/demo/7")).body, {
    route: "id",
  });
});

test("[001-AC11] broken address or body gets the stable error contract", async () => {
  const demo = app({
    method: "POST",
    path: "/api/demo/:id",
    handler: async () => ({ statusCode: 200, body: {} }),
  });
  const cases = [
    ["/api/demo/%zz", {}, 404, "NOT_FOUND"],
    ["/api/demo/1", "{bad", 400, "INVALID_JSON"],
    ["/api/demo/1", [], 400, "INVALID_JSON"],
    ["/api/demo/1", "5", 400, "INVALID_JSON"],
    ["/api/demo/1", { text: "x".repeat(1_000_001) }, 413, "BODY_TOO_LARGE"],
  ];
  for (const [path, body, status, code] of cases) {
    const result = await request(demo, "POST", path, body);
    assert.equal(result.statusCode, status, path);
    assert.equal(result.body.code, code);
    assert.ok(result.body.requestId);
    assert.equal(result.headers.get("x-powered-by"), null);
  }
});
