import test, { after, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import {
  enableEmail,
  enableTotp,
  PASSWORD,
  phoneCode,
  startSite,
} from "../helpers/browser.js";

const MAIL = "ali@example.test";
let s;
let me;
before(async () => {
  s = await startSite();
});
after(() => s?.close());
beforeEach(async () => {
  await s.reset();
  await s.account("ali", {
    profile: { create: { language: "en", displayName: "Ali Full Name" } },
  });
  me = s.browser("198.51.100.9");
  await me.login("ali");
});
const outcome = ({ status, body }) => [status, body.code];
const step2 = (browser, body) => browser.post("/auth/two-factor", body);
const begin = async () => {
  const browser = s.browser();
  await browser.login("ali");
  return browser;
};

test("[005-AC17] no session before the second step; the ticket opens nothing and lasts ten minutes", async () => {
  const { secret } = await enableTotp(s, me);
  s.wait(60);
  const browser = s.browser();
  const { status, body } = await browser.login("ali");
  assert.deepEqual(
    [status, body],
    [202, { next: "TWO_FACTOR", method: "TOTP" }],
  );
  assert.ok(!browser.jar.has("ig_session"));
  browser.jar.set("ig_session", browser.jar.get("ig_ticket"));
  for (const path of ["/auth/me", "/security", "/settings", "/feed"])
    assert.equal((await browser.get(path)).status, 401, path);
  browser.jar.delete("ig_session");
  const code = phoneCode(secret, s.now());
  assert.equal(
    (await step2(s.browser(), { code })).status,
    401,
    "another browser",
  );
  s.wait(601);
  assert.deepEqual(
    outcome(await step2(browser, { code: phoneCode(secret, s.now()) })),
    [401, "TICKET_EXPIRED"],
  );
  await browser.login("ali");
  assert.equal(
    (await step2(browser, { code: phoneCode(secret, s.now()) })).status,
    200,
  );
  assert.equal((await browser.get("/auth/me")).body.account.username, "ali");
});

test("[005-AC18] email code is sent after the right password, address is hidden, again in 60 seconds", async () => {
  await enableEmail(s, me, MAIL);
  s.wait(61);
  s.mails.length = 0;
  const browser = s.browser();
  await browser.login("ali", "wrong-one");
  assert.equal(s.mails.length, 0);
  const { body } = await browser.login("ali");
  assert.deepEqual(body, {
    next: "TWO_FACTOR",
    method: "EMAIL",
    emailHint: "a***@example.test",
    resendInSeconds: 60,
  });
  assert.ok(!JSON.stringify(body).includes("Full Name"));
  assert.equal(s.mails.length, 1);
  assert.equal(
    (await browser.login("ali")).status,
    202,
    "same browser keeps its code",
  );
  assert.equal(s.mails.length, 1);
  assert.equal((await browser.post("/auth/two-factor/resend")).status, 429);
  s.wait(60);
  assert.equal((await browser.post("/auth/two-factor/resend")).status, 202);
  assert.equal((await step2(browser, { code: s.codeFor(MAIL) })).status, 200);
});

test("[005-AC19] a used code and the codes before it are refused", async () => {
  const { secret } = await enableTotp(s, me);
  s.wait(300);
  const [first, second] = [await begin(), await begin()];
  const early = phoneCode(secret, new Date(s.now().getTime() - 30_000));
  const code = phoneCode(secret, s.now());
  assert.equal((await step2(first, { code })).status, 200);
  assert.deepEqual(outcome(await step2(second, { code })), [
    400,
    "CODE_INVALID",
  ]);
  assert.deepEqual(outcome(await step2(second, { code: early })), [
    400,
    "CODE_INVALID",
  ]);
  const next = phoneCode(secret, new Date(s.now().getTime() + 30_000));
  assert.equal((await step2(second, { code: next })).status, 200);
});

test("[005-AC20] a backup code works once, seven stay, a foreign one does not work", async () => {
  const { codes } = await enableTotp(s, me);
  await s.account("vali");
  const vali = s.browser("198.51.100.8");
  await vali.login("vali");
  const foreign = await enableTotp(s, vali);
  const browser = await begin();
  assert.equal(
    (await step2(browser, { backupCode: foreign.codes[0] })).status,
    400,
  );
  const spaced = `${codes[0].slice(0, 4)} ${codes[0].slice(4)}`;
  assert.equal((await step2(browser, { backupCode: spaced })).status, 200);
  assert.deepEqual((await browser.get("/security")).body.twoFactor, {
    method: "TOTP",
    backupCodesLeft: 7,
  });
  assert.equal(
    (await step2(await begin(), { backupCode: codes[0] })).status,
    400,
  );
});

test("[005-AC21] two requests at once with one code give one session", async () => {
  const { codes, secret } = await enableTotp(s, me);
  s.wait(300);
  for (const body of [
    { backupCode: codes[0] },
    { code: phoneCode(secret, s.now()) },
  ]) {
    const browsers = [await begin(), await begin()];
    const before = await s.db.session.count();
    const answers = await Promise.all(
      browsers.map((browser) => step2(browser, body)),
    );
    assert.deepEqual(answers.map((a) => a.status).sort(), [200, 400]);
    assert.equal(await s.db.session.count(), before + 1);
  }
  // Як чипта бо ду рамзи гуногун.
  const browser = await begin();
  const twice = await Promise.all(
    [codes[1], codes[2]].map((backupCode) => step2(browser, { backupCode })),
  );
  assert.equal(twice.filter((a) => a.status === 200).length, 1);
});

test("[005-AC22] the fifth wrong code of any kind ends the step and blocks login", async () => {
  const { codes, secret } = await enableTotp(s, me);
  s.wait(300);
  const browser = await begin();
  for (const body of [
    { code: "000" },
    { backupCode: "1" },
    { code: "111" },
    { backupCode: "2" },
  ])
    assert.deepEqual(outcome(await step2(browser, body)), [
      400,
      "CODE_INVALID",
    ]);
  const fifth = await step2(browser, { code: "222" });
  assert.deepEqual(
    [...outcome(fifth), fifth.body.retryAfterSeconds],
    [429, "TOO_MANY_ATTEMPTS", 60],
  );
  assert.deepEqual(
    outcome(await step2(browser, { code: phoneCode(secret, s.now()) })),
    [401, "TICKET_EXPIRED"],
  );
  assert.deepEqual(outcome(await browser.login("ali")), [
    429,
    "TOO_MANY_ATTEMPTS",
  ]);
  s.wait(61);
  assert.equal((await browser.login("ali")).status, 202);
  assert.equal((await step2(browser, { backupCode: codes[0] })).status, 200);
});

test("[005-AC23] right password does not clear 2FA failures, full login does; addresses are separate", async () => {
  const { codes } = await enableTotp(s, me);
  const browser = await begin();
  for (let i = 0; i < 4; i += 1) await step2(browser, { code: "0" });
  await browser.login("ali");
  const elsewhere = s.browser("192.0.2.77");
  await elsewhere.login("ali");
  assert.equal((await step2(elsewhere, { code: "0" })).status, 400);
  assert.equal((await step2(browser, { code: "0" })).status, 429);
  s.wait(61);
  await browser.login("ali");
  assert.equal((await step2(browser, { backupCode: codes[0] })).status, 200);
  const again = await begin();
  for (let i = 0; i < 4; i += 1)
    assert.equal((await step2(again, { code: "0" })).status, 400);
  assert.equal((await step2(again, { code: "0" })).body.retryAfterSeconds, 60);
});

test("[005-AC11] without TOTP_KEY the method is unavailable, backup codes still work", async () => {
  const { codes, secret } = await enableTotp(s, me);
  s.wait(300);
  // Ҳамон база, вале сервери бе калид.
  const bare = await startSite({ totpKey: null }, { db: s.db });
  try {
    const browser = bare.browser();
    await browser.login("ali");
    const code = phoneCode(secret, bare.now());
    assert.deepEqual(outcome(await step2(browser, { code })), [
      503,
      "TOTP_UNAVAILABLE",
    ]);
    assert.equal((await step2(browser, { backupCode: codes[0] })).status, 200);
    assert.equal((await browser.get("/security")).body.totpAvailable, false);
    const start = await browser.post("/security/two-factor", {
      password: PASSWORD,
      method: "TOTP",
    });
    assert.deepEqual(outcome(start), [503, "TOTP_UNAVAILABLE"]);
  } finally {
    await bare.close({ keep: true });
  }
});
