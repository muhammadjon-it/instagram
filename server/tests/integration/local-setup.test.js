import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { authenticate } from "../../src/middleware/auth.js";
import { startStack, testDatabaseUrl } from "../helpers/env.js";

const run = promisify(execFile);
const setup = (url) =>
  run(process.execPath, ["prisma/setup-local.mjs"], {
    env: { ...process.env, LOCAL_DATABASE_URL: url },
  });

test("local setup gives everyone the same accounts and can be repeated", async (t) => {
  const s = await startStack({ authenticate });
  t.after(() => s.close());
  await setup(testDatabaseUrl());
  const bio = "Матни худам";
  await s.db.profile.update({
    where: { accountId: "demo_ali" },
    data: { bio },
  });
  await setup(testDatabaseUrl());

  const names = await s.db.account.findMany({ orderBy: { username: "asc" } });
  assert.deepEqual(
    names.map((row) => row.username),
    ["ali", "madina", "vali"],
  );
  const profile = await s.db.profile.findUnique({
    where: { accountId: "demo_ali" },
  });
  assert.equal(profile.bio, bio);
  for (const username of ["ali", "vali", "madina"]) {
    const res = await fetch(`${s.base}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username, password: "sanjish-2026" }),
    });
    assert.equal(res.status, 200, username);
  }
});

test("demo accounts never go to a database on the internet", async () => {
  await assert.rejects(
    setup("postgresql://u:p@ep-x.neon.tech/neondb"),
    /LOCAL_DATABASE_URL/,
  );
});
