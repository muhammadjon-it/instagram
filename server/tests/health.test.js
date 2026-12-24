import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";
import { request } from "./helpers/request.js";

test("[001-AC10] health route returns a safe response", async () => {
  const app = createApp();
  const response = await request(app, "GET", "/health");
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body, { ok: true });
});
