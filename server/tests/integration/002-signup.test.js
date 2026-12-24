import test, { before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { authenticate } from "../../src/middleware/auth.js";
import { startStack } from "../helpers/env.js";

let s;
let clock;
let failMail;
const mails = [];
before(async () => {
  s = await startStack({
    authenticate,
    now: () => clock,
    mailer: {
      async send(mail) {
        if (failMail) throw new Error("smtp secret detail");
        mails.push(mail);
      },
    },
  });
});
after(() => s?.close());
beforeEach(async () => {
  clock = new Date("2026-12-24T12:00:00Z");
  failMail = false;
  mails.length = 0;
  await s.db.$executeRawUnsafe('TRUNCATE "Account", "EmailChallenge" CASCADE');
});
const wait = (seconds) => {
  clock = new Date(clock.getTime() + seconds * 1000);
};

const form = {
  email: "Ali@example.test",
  password: "gulu-bulbul",
  username: "Ali",
  birthDate: "2000-05-07",
  displayName: "Алӣ",
  language: "ru",
};

// Браузере, ки cookie-ҳояшро нигоҳ медорад.
function browser() {
  const jar = new Map();
  return {
    jar,
    async send(method, path, body) {
      const cookie = [...jar].map((pair) => pair.join("=")).join("; ");
      const result = await s.call(null, method, `/api/auth/${path}`, body, {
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
      return this.send("POST", "signup", { ...form, ...change });
    },
    resend(body = {}) {
      return this.send("POST", "signup/resend", body);
    },
    verify(code, rest) {
      return this.send("POST", "signup/verify", { code, ...rest });
    },
  };
}
const lastCode = () => mails.at(-1).text.match(/\b\d{6}\b/)[0];
const otherCode = (code) => (code === "111111" ? "222222" : "111111");

test("[002-AC2] code goes to the email in the chosen language", async () => {
  const b = browser();
  const { status, body } = await b.signup();
  assert.equal(status, 202);
  assert.deepEqual(body, {
    email: "ali@example.test",
    expiresAt: "2026-12-24T12:10:00.000Z",
    resendInSeconds: 60,
  });
  assert.equal(mails.length, 1);
  assert.equal(mails[0].to, "ali@example.test");
  assert.match(mails[0].text, /Ваш код/);
  for (const [language, words] of [
    ["tg", /Рамзи шумо/],
    ["en", /Your code/],
  ]) {
    await browser().signup({ email: `${language}@example.test`, language });
    assert.match(mails.at(-1).text, words);
  }
  assert.equal(await s.db.account.count(), 0, "no account before the code");
});

test("[002-AC3] [002-AC36] right code makes a public personal account and signs in", async () => {
  const b = browser();
  await b.signup();
  const { status, body } = await b.verify(lastCode());
  assert.equal(status, 201);
  assert.equal(body.account.username, "ali");
  assert.equal(body.account.language, "ru");
  const row = await s.db.account.findUnique({
    where: { username: "ali" },
    include: { profile: true },
  });
  assert.deepEqual(
    [row.accountType, row.visibility, row.profile.displayName],
    ["PERSONAL", "PUBLIC", "Алӣ"],
  );
  assert.equal(row.birthDate.toISOString().slice(0, 10), "2000-05-07");
  const me = await b.send("GET", "me");
  assert.equal(me.status, 200);
  assert.equal(me.body.account.id, row.id);
  assert.ok(!b.jar.has("ig_signup"));
});

test("[002-AC4] wrong, old, used and foreign codes are refused", async () => {
  const b = browser();
  await b.signup();
  const code = lastCode();
  const wrong = await b.verify(otherCode(code));
  assert.deepEqual([wrong.status, wrong.body.code], [400, "CODE_INVALID"]);
  assert.equal((await browser().verify(code)).body.code, "CODE_EXPIRED");
  assert.equal((await b.verify(undefined)).body.code, "CODE_INVALID");
  wait(600);
  assert.equal((await b.verify(code)).body.code, "CODE_EXPIRED");
  assert.equal(await s.db.account.count(), 0);

  await b.resend();
  const token = b.jar.get("ig_signup");
  assert.equal((await b.verify(lastCode())).status, 201);
  b.jar.set("ig_signup", token);
  assert.equal((await b.verify(lastCode())).body.code, "CODE_EXPIRED");
  assert.equal(await s.db.account.count(), 1);
});

test("[002-AC5] fifth wrong code kills the code", async () => {
  const b = browser();
  await b.signup();
  const code = lastCode();
  const answers = [];
  for (let i = 0; i < 5; i += 1)
    answers.push((await b.verify(otherCode(code))).body.code);
  assert.deepEqual(answers, [
    ...Array(4).fill("CODE_INVALID"),
    "CODE_ATTEMPTS_EXCEEDED",
  ]);
  assert.equal((await b.verify(code)).body.code, "CODE_ATTEMPTS_EXCEEDED");
  wait(60);
  await b.resend();
  assert.equal((await b.verify(lastCode())).status, 201);
});

test("[002-AC5] parallel guesses do not pass the limit", async () => {
  const b = browser();
  await b.signup();
  const code = lastCode();
  await Promise.all(
    Array.from({ length: 12 }, () => b.verify(otherCode(code))),
  );
  const [row] = await s.db.emailChallenge.findMany();
  assert.equal(row.attempts, 5);
});

test("[002-AC6] new code after 60 seconds replaces the old one", async () => {
  const b = browser();
  await b.signup();
  const old = lastCode();
  wait(60);
  assert.equal((await b.resend()).status, 202);
  assert.equal(mails.length, 2);
  if (old !== lastCode())
    assert.equal((await b.verify(old)).body.code, "CODE_INVALID");
  assert.equal((await b.verify(lastCode())).status, 201);
});

test("[002-AC35] no second email within 60 seconds from any browser", async () => {
  const b = browser();
  await b.signup();
  wait(15);
  const early = await b.resend();
  assert.deepEqual(
    [early.status, early.body.code, early.body.retryAfterSeconds],
    [429, "CODE_TOO_SOON", 45],
  );
  assert.equal((await browser().signup()).status, 429);
  await b.signup({ email: "second@example.test", username: "second" });
  assert.equal(
    (await b.signup()).status,
    429,
    "switching emails is no way out",
  );
  assert.equal(mails.length, 2);
});

test("[002-AC7] [002-AC35] failed email is reported, may be repeated at once and keeps the old code", async () => {
  const b = browser();
  failMail = true;
  const failed = await b.signup();
  assert.deepEqual(
    [failed.status, failed.body.code],
    [503, "MAIL_UNAVAILABLE"],
  );
  failMail = false;
  assert.equal((await b.signup()).status, 202);
  const code = lastCode();
  wait(60);
  failMail = true;
  assert.equal((await b.resend()).status, 503);
  assert.equal((await b.verify(code)).status, 201);
});

test("[002-AC8] taken name or email, in any letter case", async () => {
  const b = browser();
  await b.signup();
  await b.verify(lastCode());
  const { status, body } = await browser().signup({
    email: "ALI@EXAMPLE.test",
    username: "aLi",
  });
  assert.equal(status, 409);
  assert.deepEqual(body.fieldErrors, {
    email: { code: "TAKEN" },
    username: { code: "TAKEN" },
  });
  assert.equal(mails.length, 1);
});

test("[002-AC8] name taken after the code was sent: new name, same code", async () => {
  const [slow, fast] = [browser(), browser()];
  await slow.signup();
  const code = lastCode();
  await fast.signup({ email: "fast@example.test" });
  await fast.verify(lastCode());
  const taken = await slow.verify(code);
  assert.equal(taken.status, 409);
  assert.deepEqual(taken.body.fieldErrors, { username: { code: "TAKEN" } });
  assert.equal((await slow.signup({ username: "ali2" })).status, 202);
  assert.equal(mails.length, 2, "no third email");
  const done = await slow.verify(code);
  assert.deepEqual([done.status, done.body.account.username], [201, "ali2"]);
});

test("[002-AC9] [002-AC31] wrong form gets field errors and no code", async () => {
  const { status, body } = await browser().signup({
    email: "x",
    birthDate: "2020-01-01",
  });
  assert.equal(status, 400);
  assert.deepEqual(body.fieldErrors, {
    email: { code: "INVALID" },
    birthDate: { code: "TOO_YOUNG" },
  });
  assert.equal(mails.length, 0);
});

test("[002-AC27] double click makes one code and one account", async () => {
  const b = browser();
  const answers = await Promise.all([b.signup(), b.signup()]);
  assert.deepEqual(answers.map((a) => a.status).sort(), [202, 429]);
  assert.equal(mails.length, 1);
  const winner = answers.find((a) => a.status === 202);
  b.jar.set("ig_signup", winner.cookies[0].split(";")[0].split("=")[1]);
  const code = lastCode();
  const done = await Promise.all([b.verify(code), b.verify(code)]);
  assert.deepEqual(done.map((a) => a.status).sort(), [201, 400]);
  assert.equal(await s.db.account.count(), 1);
});

test("[002-AC43] last form of the same browser wins, another browser's code does not fit", async () => {
  const [mine, stranger] = [browser(), browser()];
  await stranger.signup({ username: "stranger" });
  const foreign = lastCode();
  wait(60);
  await mine.signup({ username: "first" });
  await mine.signup({ username: "last", displayName: "Охирин" });
  const code = lastCode();
  if (foreign !== code)
    assert.equal((await mine.verify(foreign)).body.code, "CODE_INVALID");
  const { body } = await mine.verify(code);
  assert.deepEqual(
    [body.account.username, body.account.displayName],
    ["last", "Охирин"],
  );
});

test("[002] password, code and token stay out of logs, answers and tables", async () => {
  const b = browser();
  const answers = [await b.signup()];
  const code = lastCode();
  const signupToken = b.jar.get("ig_signup");
  const pending = await s.db.emailChallenge.findMany();
  answers.push(await b.verify(otherCode(code)), await b.verify(code));
  answers.push(await b.send("GET", "me"));
  failMail = true;
  answers.push(await browser().signup({ email: "f@f.test", username: "f" }));
  const tables = JSON.stringify([
    pending,
    await s.db.emailChallenge.findMany(),
    await s.db.account.findMany(),
    await s.db.session.findMany(),
  ]);
  const said = JSON.stringify(answers.map((a) => a.body)) + s.logs.join("");
  for (const secret of [form.password, signupToken, b.jar.get("ig_session")]) {
    assert.ok(!tables.includes(secret));
    assert.ok(!said.includes(secret));
  }
  assert.ok(!tables.includes(`"${code}"`));
  assert.ok(!said.includes(code));
  assert.ok(!said.includes("smtp secret detail"));
  const [used] = await s.db.emailChallenge.findMany({
    where: { usedAt: { not: null } },
  });
  assert.deepEqual(used.payload, {}, "used form keeps no password hash");

  const id = answers[2].body.account.id;
  failMail = false;
  const other = browser();
  await other.signup({ email: "o@o.test", username: "other" });
  await other.verify(lastCode());
  const seen = await s.call(null, "GET", `/api/accounts/${id}`, undefined, {
    cookie: `ig_session=${other.jar.get("ig_session")}`,
  });
  assert.equal(seen.status, 200);
  assert.ok(!("email" in seen.body) && !("birthDate" in seen.body));
});

test("[002-AC36] [002-AC2] language changed on the code step is used", async () => {
  const b = browser();
  await b.signup({ language: "tg" });
  wait(61);
  await b.resend({ language: "en" });
  assert.match(mails.at(-1).text, /Your code/);
  const { body } = await b.verify(lastCode(), { language: "ru" });
  assert.equal(body.account.language, "ru");

  const other = browser();
  const second = { email: "b@example.test", username: "b", language: "en" };
  await other.signup(second);
  const kept = await other.verify(lastCode(), { language: "xx" });
  assert.equal(kept.body.account.language, "en", "unknown language is ignored");
});

test("[002-AC10] password of spaces that sign-up accepts also logs in", async () => {
  const b = browser();
  const password = " ".repeat(6);
  await b.signup({ password });
  assert.equal((await b.verify(lastCode())).status, 201);
  const { status } = await browser().send("POST", "login", {
    username: "ali",
    password,
  });
  assert.equal(status, 200);
});
