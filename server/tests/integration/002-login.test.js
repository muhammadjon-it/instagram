import test, { before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { authenticate } from "../../src/middleware/auth.js";
import { hashPassword } from "../../src/services/password.js";
import { startStack } from "../helpers/env.js";

let s;
let clock;
before(async () => {
  s = await startStack({ authenticate, now: () => clock });
  await s.db.account.create({
    data: {
      username: "ali",
      email: "ali@example.test",
      passwordHash: await hashPassword("gulu-bulbul"),
      profile: { create: { language: "en" } },
    },
  });
});
after(() => s?.close());
beforeEach(async () => {
  clock = new Date("2026-12-24T12:00:00Z");
  await s.db.loginThrottle.deleteMany();
});
const wait = (seconds) => {
  clock = new Date(clock.getTime() + seconds * 1000);
};
const login = (username, password, from = "203.0.113.7", cookie = "") =>
  s.call(
    null,
    "POST",
    "/api/auth/login",
    { username, password },
    { "x-forwarded-for": from, cookie },
  );
const right = (from) => login("ali", "gulu-bulbul", from);
const wrong = (from, name = "ali") => login(name, "wrong-one", from);
const sessionOf = (result) => result.cookies[0].split(";")[0];
const me = (cookie) =>
  s.call(null, "GET", "/api/auth/me", undefined, { cookie });

test("[002-AC10] [002-AC17] login opens a session and returns the account language", async () => {
  const result = await login(" ALI ", "gulu-bulbul");
  assert.equal(result.status, 200);
  assert.deepEqual(
    [result.body.account.username, result.body.account.language],
    ["ali", "en"],
  );
  assert.match(result.cookies[0], /^ig_session=.+HttpOnly/);
  const answer = await me(sessionOf(result));
  assert.equal(answer.body.account.username, "ali");
  assert.equal(answer.cookies[0].split(";")[0], sessionOf(result), "renewed");
  assert.equal((await me("")).status, 401);
});

test("[002-AC11] same answer for unknown name and wrong password", async () => {
  const answers = [await wrong(), await wrong(undefined, "nobody")];
  for (const { status, body, cookies } of answers) {
    assert.deepEqual([status, body.code], [401, "INVALID_CREDENTIALS"]);
    assert.deepEqual(cookies, []);
  }
  for (const [name, password] of [
    ["", "x"],
    ["ali", ""],
    [{}, []],
  ])
    assert.equal((await login(name, password)).status, 400);
});

test("[002-AC12] every five wrong tries double the block, up to a day", async () => {
  const codes = [];
  for (let i = 0; i < 5; i += 1) codes.push((await wrong()).status);
  assert.deepEqual(codes, [401, 401, 401, 401, 429]);
  wait(20);
  const blocked = await right();
  assert.deepEqual(
    [blocked.status, blocked.body.code, blocked.body.retryAfterSeconds],
    [429, "TOO_MANY_ATTEMPTS", 40],
  );
  wait(40);
  for (let i = 0; i < 4; i += 1) assert.equal((await wrong()).status, 401);
  assert.equal((await wrong()).body.retryAfterSeconds, 120);
  await s.db.loginThrottle.updateMany({
    data: { failures: 99, blockedUntil: null },
  });
  assert.equal((await wrong()).body.retryAfterSeconds, 24 * 60 * 60);
});

test("[002-AC12] block holds one name from one address, and unknown names too", async () => {
  for (let i = 0; i < 5; i += 1) await wrong();
  assert.equal((await right()).status, 429);
  assert.equal((await right("198.51.100.4")).status, 200);
  assert.equal((await wrong(undefined, "someone")).status, 401);
  for (let i = 0; i < 5; i += 1) await wrong(undefined, "nobody");
  assert.equal((await wrong(undefined, "nobody")).status, 429);
  for (let i = 0; i < 5; i += 1) await wrong(`2001:db8:1:2::${i + 1}`);
  assert.equal((await right("2001:db8:1:2:ffff::9")).status, 429, "same /64");
  assert.equal((await right("2001:db8:1:3::1")).status, 200);
});

test("[002-AC12] success starts the count from zero", async () => {
  for (let i = 0; i < 4; i += 1) await wrong();
  assert.equal((await right()).status, 200);
  for (let i = 0; i < 4; i += 1) assert.equal((await wrong()).status, 401);
});

test("[002-AC12] parallel guesses do not pass the limit", async () => {
  const answers = await Promise.all(Array.from({ length: 12 }, () => wrong()));
  assert.equal(answers.filter((a) => a.status === 401).length, 4);
  const [row] = await s.db.loginThrottle.findMany();
  assert.equal(row.failures, 5);
});

test("[002-AC13] logout ends the session on the server", async () => {
  const cookie = sessionOf(await right());
  const out = await s.call(null, "POST", "/api/auth/logout", {}, { cookie });
  assert.deepEqual([out.status, out.body], [200, { ok: true }]);
  assert.match(out.cookies[0], /^ig_session=;.*Max-Age=0/);
  assert.equal((await me(cookie)).status, 401);
  assert.equal(
    (await s.call(null, "POST", "/api/auth/logout", {})).status,
    200,
  );
});

test("[002-AC10] new login in the same browser ends its old session", async () => {
  const old = sessionOf(await right());
  const fresh = sessionOf(await login("ali", "gulu-bulbul", undefined, old));
  assert.equal((await me(old)).status, 401);
  assert.equal((await me(fresh)).status, 200);
});

test("[002-AC40] login from a foreign site is refused", async () => {
  const { status } = await s.call(
    null,
    "POST",
    "/api/auth/login",
    { username: "ali", password: "gulu-bulbul" },
    { origin: "https://evil.test" },
  );
  assert.equal(status, 403);
});
