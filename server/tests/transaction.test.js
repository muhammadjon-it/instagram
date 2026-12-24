import test from "node:test";
import assert from "node:assert/strict";
import { withTransaction } from "../src/db/transaction.js";

test("[001-AC7] transaction helper delegates work to database transaction", async () => {
  const calls = [];
  const db = {
    $transaction: async (work) => {
      calls.push("begin");
      const result = await work({ marker: "tx" });
      calls.push("commit");
      return result;
    },
  };
  const result = await withTransaction(db, async (tx) => tx.marker);
  assert.equal(result, "tx");
  assert.deepEqual(calls, ["begin", "commit"]);
});
