import assert from "node:assert/strict";
import test from "node:test";
import { createRankedLists } from "../src/services/rankedLists.js";

test("[010-AC31] five open lists of a person stay, the sixth replaces the oldest", () => {
  const lists = createRankedLists();
  const other = lists.add("vali", ["x"]);
  const keys = [];
  for (let n = 1; n <= 5; n++) {
    keys.push(lists.add("ali", [`r${n}`]));
    assert.deepEqual(
      keys.map((key) => lists.get("ali", key)),
      keys.map((_, index) => [`r${index + 1}`]),
    );
  }
  lists.add("ali", ["r6"]);
  assert.equal(lists.get("ali", keys[0]), null);
  assert.deepEqual(lists.get("ali", keys[1]), ["r2"]);
  assert.deepEqual(lists.get("vali", other), ["x"]);
});
