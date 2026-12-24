import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";
import { request } from "./helpers/request.js";

test("[001-AC11] API returns stable error contract for unknown route", async () => {
  const result = await request(createApp({ db: {} }), "GET", "/missing");
  assert.equal(result.statusCode, 404);
  assert.equal(result.body.code, "NOT_FOUND");
  assert.equal(result.body.messageKey, "errors.notFound");
  assert.ok(result.body.requestId);
});

test("[001-AC3] without the 002 session check every route stays closed", async () => {
  const result = await request(
    createApp({ db: {} }),
    "GET",
    "/api/accounts/a1",
  );
  assert.equal(result.statusCode, 401);
});
