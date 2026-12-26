import test, { before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { authenticate } from "../../src/middleware/auth.js";
import { createAccountRemoval } from "../../src/services/accountRemoval.js";
import { SmsRejected } from "../../src/sms/sms.js";
import { startStack } from "../helpers/env.js";

let s;
let clock;
let smsError;
const mails = [];
const texts = [];
before(async () => {
  s = await startStack({
    authenticate,
    now: () => clock,
    mailer: { send: async (mail) => void mails.push(mail) },
    sms: {
      async send(message) {
        if (smsError) throw smsError;
        texts.push(message);
      },
    },
  });
});
after(() => s?.close());
beforeEach(async () => {
  clock = new Date("2026-12-26T12:00:00Z");
  smsError = null;
  mails.length = 0;
  texts.length = 0;
  await s.db.$executeRawUnsafe(
    'TRUNCATE "Account", "EmailChallenge", "SmsSend", "LoginThrottle" CASCADE',
  );
});
const wait = (seconds) => {
  clock = new Date(clock.getTime() + seconds * 1000);
};

const PHONE = "+992901234567";
const form = {
  channel: "SMS",
  phone: "90 123-45-67",
  password: "gulu-bulbul",
  username: "ali",
  birthDate: "2000-05-07",
  displayName: "",
  language: "ru",
};

const byEmail = {
  channel: undefined,
  phone: undefined,
  email: "ali@example.test",
};

function browser() {
  const jar = new Map();
  return {
    jar,
    async send(method, path, body) {
      const cookie = [...jar].map((pair) => pair.join("=")).join("; ");
      const result = await s.call(null, method, `/api/${path}`, body, {
        cookie,
      });
      for (const line of result.cookies) {
        const [name, value] = line.split(";")[0].split("=");
        if (value) jar.set(name, value);
        else jar.delete(name);
      }
      return result;
    },
    signup(change) {
      return this.send("POST", "auth/signup", { ...form, ...change });
    },
    resend() {
      return this.send("POST", "auth/signup/resend", {});
    },
    verify(code) {
      return this.send("POST", "auth/signup/verify", { code });
    },
  };
}
const smsCode = () => texts.at(-1).text.match(/\b\d{4}\b/)[0];
const mailCode = () => mails.at(-1).text.match(/\b\d{6}\b/)[0];
const other = (code) => (code === "1111" ? "2222" : "1111");
async function smsAccount(change) {
  const b = browser();
  await b.signup(change);
  assert.equal((await b.verify(smsCode())).status, 201);
  return b;
}

test("[042-AC1] [042-AC2] [042-AC3] a four-digit SMS code creates the account", async () => {
  const b = browser();
  const { status, body } = await b.signup();
  assert.equal(status, 202);
  assert.deepEqual(body, {
    phone: PHONE,
    expiresAt: "2026-12-26T12:10:00.000Z",
    resendInSeconds: 60,
  });
  assert.equal(texts[0].to, PHONE);
  assert.match(texts[0].text, /^Код подтверждения: \d{4}\./);
  assert.equal(mails.length, 0);
  assert.equal(await s.db.account.count(), 0, "no account before the code");
  assert.equal((await b.verify(other(smsCode()))).body.code, "CODE_INVALID");
  const done = await b.verify(smsCode());
  assert.equal(done.status, 201);
  const { account } = (await b.send("GET", "auth/me")).body;
  assert.deepEqual(
    [account.phone, account.email, account.emailVerified],
    [PHONE, null, false],
  );
});

test("[042-AC1] email stays the default way with a six-digit code", async () => {
  const b = browser();
  await b.signup(byEmail);
  assert.equal(texts.length, 0);
  const { account } = (await b.verify(mailCode())).body;
  assert.deepEqual([account.phone, account.emailVerified], [null, true]);
});

test("[042-AC4] only Tajik numbers are accepted, in the usual spellings", async () => {
  for (const [phone, code] of [
    ["", "REQUIRED"],
    [undefined, "REQUIRED"],
    ["12345", "INVALID"],
    ["+79001234567", "INVALID"],
    ["90123456a", "INVALID"],
    [901234567, "INVALID"],
  ]) {
    const { status, body } = await browser().signup({ phone });
    assert.equal(status, 400);
    assert.deepEqual(body.fieldErrors, { phone: { code } }, String(phone));
  }
  assert.equal((await browser().signup({ channel: "FAX" })).status, 400);
  assert.equal(texts.length, 0);
  await browser().signup({ phone: "+992 (90) 123 45 67" });
  assert.equal(texts[0].to, PHONE);
});

test("[042-AC4] one number belongs to one account", async () => {
  await smsAccount();
  const { status, body } = await browser().signup({
    username: "vali",
    phone: "992901234567",
  });
  assert.equal(status, 409);
  assert.deepEqual(body.fieldErrors, { phone: { code: "TAKEN" } });
  assert.equal(texts.length, 1);
});

test("[042-AC5] a number gets three SMS in 24 hours", async () => {
  const b = browser();
  await b.signup();
  assert.equal((await b.resend()).body.code, "CODE_TOO_SOON");
  for (let i = 0; i < 2; i += 1) {
    wait(60);
    assert.equal((await b.resend()).status, 202);
  }
  const last = smsCode();
  wait(60);
  const { status, body } = await b.resend();
  assert.deepEqual([status, body.code], [429, "SMS_LIMIT"]);
  assert.equal(body.retryAfterSeconds, 24 * 3600 - 180);
  assert.equal(texts.length, 3);
  assert.equal((await b.verify(last)).status, 201, "the last code still works");
  wait(24 * 3600);
  const again = await browser().signup({
    phone: "901234568",
    username: "vali",
  });
  assert.equal(again.status, 202);
  assert.equal(await s.db.smsSend.count(), 1, "old rows are cleaned");
});

test("[042-AC5] one address gets ten SMS, also in parallel", async () => {
  const answers = await Promise.all(
    Array.from({ length: 12 }, (_, i) =>
      browser().signup({
        phone: `9000000${10 + i}`,
        username: `user${i}`,
      }),
    ),
  );
  assert.equal(answers.filter((a) => a.status === 202).length, 10);
  assert.equal(texts.length, 10);
});

test("[042-AC7] SMS is down: a clear error, email works from the same form", async () => {
  const b = browser();
  smsError = new SmsRejected("119");
  const failed = await b.signup();
  assert.deepEqual([failed.status, failed.body.code], [503, "SMS_UNAVAILABLE"]);
  assert.equal(await s.db.smsSend.count(), 0, "a refused SMS costs nothing");
  smsError = new Error("timeout");
  assert.equal((await b.signup()).status, 503);
  assert.equal(await s.db.smsSend.count(), 1, "a silent one may have gone");
  assert.ok(!s.logs.join("").includes("901234567"));
  assert.equal((await b.signup(byEmail)).status, 202);
  const { account } = (await b.verify(mailCode())).body;
  assert.deepEqual([account.phone, account.emailVerified], [null, true]);
});

test("[042-AC6] after switching to email the SMS code no longer fits", async () => {
  const b = browser();
  await b.signup();
  const code = smsCode();
  await b.signup(byEmail);
  assert.equal((await b.verify(code)).body.code, "CODE_INVALID");
  assert.equal((await b.verify(mailCode())).status, 201);
});

test("[042-AC9] an account without email gets no code by username and no two-factor codes", async () => {
  const b = await smsAccount();
  const start = await browser().send("POST", "auth/recovery", { login: "ali" });
  assert.equal(start.status, 202, "the answer does not give it away");
  assert.equal(mails.length, 0);
  const factor = await b.send("POST", "security/two-factor", {
    password: form.password,
    method: "EMAIL",
  });
  assert.deepEqual(
    [factor.status, factor.body.code],
    [409, "EMAIL_UNVERIFIED"],
  );
});

test("[042-AC10] the owner adds an email later in Settings", async () => {
  const b = await smsAccount();
  const start = (body) => b.send("POST", "security/email", body);
  assert.equal(
    (await start({ email: "new@example.test", password: "nope" })).body.code,
    "PASSWORD_WRONG",
  );
  const sent = await start({
    email: " New@Example.test ",
    password: form.password,
  });
  assert.deepEqual(sent.body, {
    email: "new@example.test",
    resendInSeconds: 60,
  });
  wait(60);
  assert.equal((await b.send("POST", "security/email/resend")).status, 202);
  const stranger = await smsAccount({
    username: "vali",
    phone: "901234560",
  });
  stranger.jar.set("ig_ticket", b.jar.get("ig_ticket"));
  const code = mailCode();
  const confirm = (who) => who.send("POST", "security/email/confirm", { code });
  assert.equal((await confirm(stranger)).body.code, "CODE_EXPIRED");
  assert.equal((await confirm(b)).status, 200);
  const { account } = (await b.send("GET", "auth/me")).body;
  assert.deepEqual(
    [account.email, account.emailVerified],
    ["new@example.test", true],
  );
  await browser().send("POST", "auth/recovery", { login: "ali" });
  assert.equal(mails.at(-1).to, "new@example.test");
  assert.equal(
    (await start({ email: "x@example.test", password: form.password })).status,
    409,
  );
});

test("[042-AC11] the inner address of an account without email is never shown", async () => {
  const b = await smsAccount();
  const [row] = await s.db.account.findMany();
  assert.match(row.email, /@invalid$/);
  assert.ok(!row.email.includes("901234567"));
  const me = await b.send("GET", "auth/me");
  assert.ok(!JSON.stringify(me.body).includes("@invalid"));
  await s.db.account.create({
    data: { username: "vali", email: "vali@example.test", passwordHash: "x" },
  });
  const taken = await b.send("POST", "security/email", {
    email: "VALI@example.test",
    password: form.password,
  });
  assert.equal(taken.status, 409);
  assert.deepEqual(taken.body.fieldErrors, { email: { code: "TAKEN" } });
});

test("[042-AC12] only the owner sees the number, deletion frees it", async () => {
  const owner = await smsAccount();
  const { account } = (await owner.send("GET", "auth/me")).body;
  const stranger = await smsAccount({
    username: "vali",
    phone: "901234560",
  });
  for (const path of [`accounts/${account.id}`, "profiles/ali", "search?q=ali"])
    assert.ok(
      !JSON.stringify((await stranger.send("GET", path)).body).includes(
        "901234567",
      ),
      path,
    );
  await s.db.account.update({
    where: { id: account.id },
    data: { state: "DELETING", deleteAt: new Date(clock - 1000) },
  });
  const removal = createAccountRemoval({
    db: s.db,
    storage: s.storage,
    now: () => clock,
    logger: s.logger,
  });
  await removal.sweep();
  const row = await s.db.account.findUnique({ where: { id: account.id } });
  assert.deepEqual([row.state, row.phone], ["DELETED", null]);
  assert.equal(await s.db.emailChallenge.count({ where: { email: PHONE } }), 0);
});

const login = (username, password = form.password) =>
  browser().send("POST", "auth/login", { username, password });

test("[042-AC14] login by username, number in any spelling, or email", async () => {
  await smsAccount();
  await s.db.account.update({
    where: { username: "ali" },
    data: { email: "ali@example.test", emailVerified: true },
  });
  for (const name of [
    "ALI",
    "901234567",
    "+992 90 123-45-67",
    " Ali@Example.test ",
  ]) {
    const { status, body } = await login(name);
    assert.deepEqual([status, body.account?.username], [200, "ali"], name);
  }
  for (const name of ["901234568", "nobody@example.test", "901234567"])
    assert.equal((await login(name, "xato-parol")).status, 401, name);
});

test("[042-AC14] a username made of someone's number: each owner enters their own account", async () => {
  await smsAccount();
  const b = browser();
  await b.signup({
    ...byEmail,
    email: "digits@example.test",
    username: "901234567",
    password: "digar-parol-9",
  });
  await b.verify(mailCode());
  assert.equal((await login("901234567")).body.account.username, "ali");
  assert.equal(
    (await login("901234567", "digar-parol-9")).body.account.username,
    "901234567",
  );
});

test("[042-AC14] different spellings of one number share the five tries", async () => {
  await smsAccount();
  const names = ["901234567", "+992901234567", "992901234567", "(90) 1234567"];
  for (let i = 0; i < 5; i += 1) await login(names[i % 4], "xato-parol");
  const { status, body } = await login("90 123 45 67");
  assert.deepEqual([status, body.code], [429, "TOO_MANY_ATTEMPTS"]);
});

test("[042-AC15] recovery by number: a four-digit SMS, a new password, the block is lifted", async () => {
  await smsAccount();
  for (let i = 0; i < 5; i += 1) await login("901234567", "xato-parol");
  assert.equal((await login("901234567")).status, 429);
  wait(61);
  const b = browser();
  const start = await b.send("POST", "auth/recovery", {
    login: "90 123 45 67",
  });
  assert.deepEqual([start.status, start.body], [202, { resendInSeconds: 60 }]);
  assert.equal(texts.length, 2);
  assert.equal(texts[1].to, PHONE);
  assert.match(texts[1].text, /^Код подтверждения: \d{4}\./);
  const verify = (code) => b.send("POST", "auth/recovery/verify", { code });
  assert.equal((await verify(other(smsCode()))).body.code, "CODE_INVALID");
  assert.equal((await verify(smsCode())).status, 200);
  const saved = await b.send("POST", "auth/recovery/password", {
    password: "nav-parol-2026",
  });
  assert.equal(saved.status, 200);
  assert.equal((await login("901234567", "nav-parol-2026")).status, 200);
  assert.equal((await login("901234567")).status, 401);
});

test("[042-AC15] an unknown number gets the same answers and no SMS", async () => {
  await smsAccount();
  texts.length = 0;
  wait(61);
  const answers = [];
  for (const number of ["901234567", "907654321"]) {
    const seen = [];
    // Рақами аввал 1 SMS-ро дар сабти ном сарф кард, пас барои дуюм низ ҷой гирем.
    if (number === "907654321")
      await s.db.smsSend.create({
        data: {
          phoneKey: crypto
            .createHash("sha256")
            .update(`+992${number}`)
            .digest("hex"),
          addressKey: "other",
          createdAt: clock,
        },
      });
    for (let i = 0; i < 3; i += 1) {
      const { status, body } = await browser().send("POST", "auth/recovery", {
        login: number,
      });
      seen.push([status, body.code ?? body]);
      wait(61);
    }
    answers.push(seen);
  }
  assert.deepEqual(answers[0], answers[1]);
  assert.deepEqual(answers[0][2], [429, "SMS_LIMIT"]);
  assert.equal(texts.length, 2);
  assert.ok(texts.every(({ to }) => to === PHONE));
});

test("[042-AC15] wrong codes for a number do not reveal its username", async () => {
  await smsAccount();
  wait(61);
  const b = browser();
  await b.send("POST", "auth/recovery", { login: "901234567" });
  const wrong = other(smsCode());
  for (let i = 0; i < 5; i += 1)
    await b.send("POST", "auth/recovery/verify", { code: wrong });
  const ask = (login) => browser().send("POST", "auth/recovery", { login });
  assert.equal((await ask("901234567")).status, 429);
  assert.equal((await ask("ali")).status, 202);
});
