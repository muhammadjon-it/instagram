import assert from "node:assert/strict";
import test from "node:test";
import { loadConfig } from "../src/config.js";

const limit = (env) => loadConfig(env).broadcast.minFollowers;

test("[015-AC2] барои эфир пешфарз 1 обуначӣ лозим, танзим онро иваз мекунад", () => {
  assert.equal(limit({}), 1);
  assert.equal(limit({ LIVE_MIN_FOLLOWERS: "1000" }), 1000);
});
