import test, { after, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { enableEmail, PASSWORD, startSite } from "../helpers/browser.js";

const MAIL = "ali@example.test";
const NEW = "nav-parol-2026";
let s;
let ali;
before(async () => {
  s = await startSite();
});
after(() => s?.close());
beforeEach(async () => {
  await s.reset();
  ali = await s.account("ali");
});

const outcome = ({ status, body }) => [status, body.code];
const ask = (browser, login = "ali") =>
  browser.post("/auth/recovery", { login, language: "ru" });
const verify = (browser, code) =>
  browser.post("/auth/recovery/verify", { code });
const save = (browser, password = NEW) =>
  browser.post("/auth/recovery/password", { password });
const wrongOf = (code) =>
  String((Number(code) + 1) % 1_000_000).padStart(6, "0");

test("[005-AC1] code goes to the account mail by name or email, unknown gets the same answer", async () => {
  const answers = [];
  for (const login of [" ALI ", MAIL, "ghost", "ghost@example.test"]) {
    const { status, body } = await ask(s.browser(), login);
    answers.push(JSON.stringify([status, body]));
  }
  assert.equal(new Set(answers).size, 1, answers.join());
  assert.equal(answers[0], '[202,{"resendInSeconds":60}]');
  assert.deepEqual(
    s.mails.map((mail) => mail.to),
    [MAIL, MAIL],
  );
  assert.equal((await ask(s.browser(), " ")).status, 400);
  assert.deepEqual(outcome(await verify(s.browser(), "123456")), [
    400,
    "CODE_EXPIRED",
  ]);
  const ghost = s.browser();
  await ask(ghost, "ghost2");
  assert.deepEqual(outcome(await verify(ghost, "123456")), [
    400,
    "CODE_INVALID",
  ]);
});

test("[005-AC2] new password is refused until the code is confirmed", async () => {
  const browser = s.browser();
  assert.deepEqual(outcome(await save(browser)), [401, "TICKET_EXPIRED"]);
  await ask(browser);
  assert.deepEqual(outcome(await save(browser)), [401, "TICKET_EXPIRED"]);
  assert.equal((await verify(browser, s.codeFor(MAIL))).status, 200);
  assert.equal((await save(browser)).status, 200);
});

test("[005-AC3] wrong, foreign, used, old and replaced codes are refused", async () => {
  const browser = s.browser();
  await ask(browser);
  const first = s.codeFor(MAIL);
  const other = s.browser();
  assert.deepEqual(outcome(await verify(other, first)), [400, "CODE_EXPIRED"]);
  assert.deepEqual(outcome(await ask(other)), [429, "CODE_TOO_SOON"]);
  assert.equal((await browser.post("/auth/recovery/resend")).status, 429);
  // Рамзи барқарорсозӣ барои сабти ном ё вуруд намегузарад.
  browser.jar.set("ig_signup", browser.jar.get("ig_recovery"));
  assert.equal(
    (await browser.post("/auth/signup/verify", { code: first })).status,
    400,
  );
  s.wait(60);
  assert.equal((await browser.post("/auth/recovery/resend")).status, 202);
  const second = s.codeFor(MAIL);
  if (second !== first)
    assert.deepEqual(outcome(await verify(browser, first)), [
      400,
      "CODE_INVALID",
    ]);
  const token = browser.jar.get("ig_recovery");
  assert.equal((await verify(browser, second)).status, 200);
  browser.jar.set("ig_recovery", token);
  assert.deepEqual(outcome(await verify(browser, second)), [
    400,
    "CODE_EXPIRED",
  ]);
  s.wait(60);
  const late = s.browser();
  await ask(late);
  s.wait(601);
  assert.deepEqual(outcome(await verify(late, s.codeFor(MAIL))), [
    400,
    "CODE_EXPIRED",
  ]);
});

test("[005-AC4] five wrong codes block recovery from this address, new codes do not help", async () => {
  const browser = s.browser();
  await ask(browser);
  const wrong = wrongOf(s.codeFor(MAIL));
  for (let i = 0; i < 4; i += 1)
    assert.deepEqual(outcome(await verify(browser, wrong)), [
      400,
      "CODE_INVALID",
    ]);
  const fifth = await verify(browser, wrong);
  assert.deepEqual(
    [...outcome(fifth), fifth.body.retryAfterSeconds],
    [429, "TOO_MANY_ATTEMPTS", 60],
  );
  assert.equal((await verify(browser, s.codeFor(MAIL))).status, 429);
  assert.equal((await ask(s.browser(), MAIL)).status, 429, "by email too");
  s.wait(61);
  await browser.post("/auth/recovery/resend");
  const again = wrongOf(s.codeFor(MAIL));
  for (let i = 0; i < 4; i += 1) await verify(browser, again);
  assert.equal((await verify(browser, again)).body.retryAfterSeconds, 120);
  const elsewhere = s.browser("198.51.100.4");
  assert.equal((await ask(elsewhere, MAIL)).status, 202);
  assert.equal((await verify(elsewhere, s.codeFor(MAIL))).status, 200);
});

test("[005-AC5] reset ends sessions and the login block, 2FA and its failures stay", async () => {
  const phone = s.browser("198.51.100.9");
  await phone.login("ali");
  await enableEmail(s, phone, MAIL);
  s.wait(61);
  const half = s.browser();
  await half.login("ali");
  await half.post("/auth/two-factor", { code: "abc" });
  for (let i = 0; i < 5; i += 1) await s.browser().login("ali", "wrong-one");
  assert.equal((await s.browser().login("ali")).status, 429);

  const browser = s.browser();
  await ask(browser);
  await verify(browser, s.codeFor(MAIL));
  assert.equal((await save(browser)).status, 200);
  assert.equal((await phone.get("/auth/me")).status, 401);
  assert.equal(
    (await browser.get("/auth/me")).status,
    401,
    "no automatic login",
  );
  assert.deepEqual(
    outcome(await half.post("/auth/two-factor", { code: "1" })),
    [401, "TICKET_EXPIRED"],
  );
  assert.deepEqual(outcome(await s.browser().login("ali", PASSWORD)), [
    401,
    "INVALID_CREDENTIALS",
  ]);
  s.wait(61);
  const entry = await s.browser().login("ali", NEW);
  assert.deepEqual([entry.status, entry.body.next], [202, "TWO_FACTOR"]);
  const failures = (await s.db.loginThrottle.findMany()).map(
    (row) => row.failures,
  );
  assert.deepEqual(failures, [1], "only the 2FA failure is left");
});

test("[005-AC6] a weak password does not ask for the code again; one use, ten minutes", async () => {
  const browser = s.browser();
  await ask(browser);
  await verify(browser, s.codeFor(MAIL));
  for (const [password, code] of [
    ["12345", "TOO_SHORT"],
    ["ali", "TOO_SHORT"],
    ["password", "COMMON"],
    ["", "REQUIRED"],
  ]) {
    const { status, body } = await save(browser, password);
    assert.deepEqual([status, body.fieldErrors.password.code], [400, code]);
  }
  const ticket = browser.jar.get("ig_ticket");
  assert.equal((await save(browser)).status, 200);
  browser.jar.set("ig_ticket", ticket);
  assert.equal((await save(browser)).status, 401);
  s.wait(61);
  await ask(browser);
  await verify(browser, s.codeFor(MAIL));
  s.wait(601);
  assert.deepEqual(outcome(await save(browser)), [401, "TICKET_EXPIRED"]);
});

test("[005-AC49] mail failure is told and does not start the 60 seconds", async () => {
  const site = s.browser();
  const { send } = s.mailer;
  s.mailer.send = async () => {
    throw new Error("SMTP is down");
  };
  assert.deepEqual(outcome(await ask(site)), [503, "MAIL_UNAVAILABLE"]);
  s.mailer.send = send;
  assert.equal((await ask(site)).status, 202);
  assert.ok(ali);
});
