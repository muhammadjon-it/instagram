import test, { after, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { startSite } from "../helpers/browser.js";

let s;
let ali;
let me;
before(async () => {
  s = await startSite();
});
after(() => s?.close());
beforeEach(async () => {
  await s.reset();
  ali = await s.account("ali");
  me = s.browser();
  await me.login("ali");
});

test("[005-AC25] time zone is kept in the account, a wrong one is refused", async () => {
  assert.equal((await me.get("/settings")).body.timeZone, null);
  assert.equal(
    (await me.patch("/settings", { timeZone: "Asia/Dushanbe" })).body.timeZone,
    "Asia/Dushanbe",
  );
  for (const timeZone of ["Mars/Base", "+05:00", 5, ""])
    assert.equal(
      (await me.patch("/settings", { timeZone })).status,
      400,
      String(timeZone),
    );
  const other = s.browser();
  assert.equal(
    (await other.login("ali")).body.account.timeZone,
    "Asia/Dushanbe",
  );
  assert.equal(
    (await me.patch("/settings", { timeZone: null })).body.timeZone,
    null,
  );
});

test("[005-AC26] language is kept in the account", async () => {
  assert.equal(
    (await me.patch("/settings", { language: "ru" })).body.language,
    "ru",
  );
  assert.equal((await me.patch("/settings", { language: "de" })).status, 400);
  assert.equal((await s.browser().login("ali")).body.account.language, "ru");
});

test("[005-AC27] theme is kept in the account and comes to another device with a cookie", async () => {
  assert.equal((await me.get("/settings")).body.theme, "LIGHT");
  await me.patch("/settings", { theme: "DARK" });
  assert.equal(me.jar.get("ig_theme"), "DARK");
  const other = s.browser();
  await other.login("ali");
  assert.equal(other.jar.get("ig_theme"), "DARK");
  await me.patch("/settings", { theme: "SYSTEM" });
  await other.get("/auth/me");
  assert.equal(other.jar.get("ig_theme"), "SYSTEM");
  assert.equal((await me.patch("/settings", { theme: "PINK" })).status, 400);
});

test("[005-AC48] unknown or foreign fields are refused", async () => {
  for (const body of [
    {},
    { accountId: "x" },
    { theme: "DARK", id: "x" },
    { constructor: "x" },
  ])
    assert.equal(
      (await me.patch("/settings", body)).status,
      400,
      JSON.stringify(body),
    );
  assert.equal((await me.get("/settings")).body.theme, "LIGHT");
});

test("[005-AC36] a report of 1–1000 characters is saved with account and time", async () => {
  const send = (text) => me.post("/settings/problems", { text });
  for (const [text, code] of [
    ["", "REQUIRED"],
    ["   ", "REQUIRED"],
    [undefined, "REQUIRED"],
    ["x".repeat(1001), "TOO_LONG"],
  ]) {
    const { status, body } = await send(text);
    assert.deepEqual([status, body.fieldErrors.text.code], [400, code]);
  }
  assert.equal((await send("я".repeat(1000))).status, 201);
  const [row, ...rest] = await s.db.problemReport.findMany();
  assert.equal(rest.length, 0);
  assert.deepEqual([row.accountId, row.text.length], [ali.id, 1000]);
  assert.ok(row.createdAt instanceof Date);
});
