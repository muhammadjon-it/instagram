import test, { before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { authenticate } from "../../src/middleware/auth.js";
import { createSession, endSession } from "../../src/services/sessions.js";
import { sessionCookie } from "../../src/utils/cookies.js";
import { visitorAddress } from "../../src/utils/address.js";
import { AppError, errorBody } from "../../src/utils/errors.js";
import { loadConfig } from "../../src/config.js";
import { makeAccount, startStack } from "../helpers/env.js";

const DAY = 24 * 60 * 60 * 1000;
let s;
let ali;
let vali;
let clock;
before(async () => {
  s = await startStack({ authenticate, now: () => clock });
  ali = await makeAccount(s.db, "ali", "PRIVATE");
  vali = await makeAccount(s.db, "vali");
});
after(() => s?.close());
beforeEach(() => {
  clock = new Date("2026-12-24T12:00:00Z");
});

const signIn = async (account) => ({
  cookie: `theme=dark; ig_session=${await createSession(s.db, { accountId: account.id, now: clock })}`,
});
const me = (headers) =>
  s.call(null, "GET", `/api/accounts/${ali.id}`, undefined, headers);

test("[002-AC10] cookie of a session opens the API as its owner", async () => {
  const { status, body } = await me(await signIn(ali));
  assert.equal(status, 200);
  assert.equal(body.email, "ali@example.test");
});

test("[002-AC14] missing, foreign or broken session gets 401 without data", async () => {
  for (const cookie of [
    "",
    "ig_session=",
    "ig_session=unknown",
    "=;;%zz=%zz",
  ]) {
    const { status, body } = await me({ cookie });
    assert.equal(status, 401, cookie);
    assert.equal(body.code, "UNAUTHENTICATED");
  }
});

test("[002-AC13] ended session is refused, another session of the user stays", async () => {
  const [phone, laptop] = [await signIn(ali), await signIn(ali)];
  await endSession(s.db, phone.cookie.split("ig_session=")[1]);
  assert.equal((await me(phone)).status, 401);
  assert.equal((await me(laptop)).status, 200);
});

test("[002-AC32] [002-AC44] session lives for a year after the last activity", async () => {
  const active = await signIn(ali);
  const idle = await signIn(ali);
  clock = new Date(clock.getTime() + 364 * DAY);
  assert.equal((await me(active)).status, 200);
  clock = new Date(clock.getTime() + 2 * DAY);
  assert.equal((await me(active)).status, 200, "activity moved the end");
  assert.equal((await me(idle)).status, 401);
});

test("[002-AC15] another account in the body is not the actor", async () => {
  const { status, body } = await s.call(
    null,
    "POST",
    "/api/follows",
    { followingId: vali.id, followerId: vali.id, actorId: vali.id },
    await signIn(ali),
  );
  assert.equal(status, 200);
  assert.equal(body.followerId, ali.id);
});

test("[002-AC40] change from a foreign site is refused, own site passes", async () => {
  const cookie = await signIn(ali);
  const patch = (headers) =>
    s.call(
      null,
      "PATCH",
      `/api/accounts/${ali.id}/visibility`,
      { visibility: "PRIVATE" },
      { ...cookie, ...headers },
    );
  for (const headers of [
    { origin: "https://evil.test" },
    { origin: "null" },
    { origin: "http://localhost:3000.evil.test" },
  ]) {
    const { status, body } = await patch(headers);
    assert.equal(status, 403, JSON.stringify(headers));
    assert.equal(body.code, "ORIGIN_NOT_ALLOWED");
  }
  assert.equal((await patch({ origin: "http://localhost:3000" })).status, 200);
  assert.equal((await patch({})).status, 200);
});

test("[002-AC10] session token is stored only as a hash", async () => {
  const { cookie } = await signIn(ali);
  const token = cookie.split("ig_session=")[1];
  const rows = await s.db.session.findMany();
  assert.ok(token.length >= 43);
  assert.ok(!JSON.stringify(rows).includes(token));
});

test("[002-AC10] cookie is hidden from scripts, lasts a year and is Secure on https", () => {
  assert.equal(
    sessionCookie("t", { secure: true }),
    "ig_session=t; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000; Secure",
  );
  assert.equal(
    sessionCookie(null, { secure: false }),
    "ig_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0",
  );
  assert.equal(loadConfig({ APP_ORIGIN: "https://a.test" }).secure, true);
  assert.deepEqual(
    loadConfig({ APP_ORIGIN: "http://a.test, http://b.test/" }),
    {
      ...loadConfig({}),
      origins: ["http://a.test", "http://b.test"],
    },
  );
});

test("[002-AC12] forwarded address counts only when our own web server sent it", () => {
  const address = (remoteAddress, forwarded) =>
    visitorAddress({
      socket: { remoteAddress },
      headers: forwarded ? { "x-forwarded-for": forwarded } : {},
    });
  assert.equal(address("127.0.0.1", "203.0.113.7"), "203.0.113.7");
  assert.equal(
    address("::ffff:127.0.0.1", "::ffff:203.0.113.7"),
    "203.0.113.7",
  );
  assert.equal(address("::1", "forged, 203.0.113.7"), "203.0.113.7");
  assert.equal(address("::1", "nonsense"), "::1");
  assert.equal(address("198.51.100.4", "203.0.113.7"), "198.51.100.4");
});

test("[002-AC12] waiting time is a part of the error answer", () => {
  const error = new AppError(429, "X", "errors.x", undefined, 42);
  assert.equal(errorBody(error).retryAfterSeconds, 42);
});
