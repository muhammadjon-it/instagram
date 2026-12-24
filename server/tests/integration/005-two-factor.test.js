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
const outcome = ({ status, body }) => [status, body.code];
const start = (method, password = PASSWORD) =>
  me.post("/security/two-factor", { password, method });
const confirm = (code) => me.post("/security/two-factor/confirm", { code });
const state = async () => (await me.get("/security")).body.twoFactor;

test("[005-AC10] email method is on after the password and the mailed code", async () => {
  assert.deepEqual(outcome(await start("EMAIL", "wrong-one")), [
    403,
    "PASSWORD_WRONG",
  ]);
  assert.equal(s.mails.length, 0);
  const { status, body } = await start("EMAIL");
  assert.deepEqual(
    [status, body],
    [202, { emailHint: "a***@example.test", resendInSeconds: 60 }],
  );
  assert.equal(await state(), null);
  assert.equal((await me.post("/security/two-factor/resend")).status, 429);
  assert.equal((await confirm(s.codeFor(MAIL))).status, 200);
  assert.deepEqual(await state(), { method: "EMAIL", backupCodesLeft: 8 });
  assert.equal((await start("SMS")).status, 400);
});

test("[005-AC11] authenticator gives the key and the link, and is on after its code", async () => {
  const { body } = await start("TOTP");
  assert.match(body.secret, /^[A-Z2-7]{26}$/);
  assert.equal(
    body.uri,
    `otpauth://totp/Instagram:ali?secret=${body.secret}&issuer=Instagram`,
  );
  assert.equal((await confirm(phoneCode(body.secret, s.now()))).status, 200);
  assert.equal((await state()).method, "TOTP");
  const row = await s.db.twoFactor.findFirst();
  assert.ok(!row.secret.includes(body.secret));
});

test("[005-AC12] unfinished or wrong setup keeps the old state; it lives ten minutes", async () => {
  await enableEmail(s, me, MAIL);
  const { body } = await start("TOTP");
  assert.deepEqual(outcome(await confirm("000")), [400, "CODE_INVALID"]);
  assert.equal((await confirm("")).status, 400);
  assert.deepEqual(await state(), { method: "EMAIL", backupCodesLeft: 8 });
  s.wait(601);
  assert.deepEqual(outcome(await confirm(phoneCode(body.secret, s.now()))), [
    401,
    "TICKET_EXPIRED",
  ]);
  assert.equal((await state()).method, "EMAIL");
  // Чиптаи ҳисоби дигар ба кор намеравад.
  await s.account("vali");
  const other = s.browser();
  await other.login("vali");
  const mine = await start("TOTP");
  other.jar.set("ig_ticket", me.jar.get("ig_ticket"));
  const stolen = await other.post("/security/two-factor/confirm", {
    code: phoneCode(mine.body.secret, s.now()),
  });
  assert.equal(stolen.status, 401);
});

test("[005-AC13] eight different codes are shown once and only their hashes are stored", async () => {
  const codes = await enableEmail(s, me, MAIL);
  assert.equal(new Set(codes).size, 8);
  for (const code of codes) assert.match(code, /^\d{8}$/);
  const rows = await s.db.backupCode.findMany();
  assert.equal(rows.length, 8);
  for (const row of rows) assert.match(row.codeHash, /^\$argon2id\$/);
  const answer = JSON.stringify((await me.get("/security")).body);
  for (const code of codes) assert.ok(!answer.includes(code));
});

test("[005-AC14] turning off removes the key and the codes", async () => {
  await enableTotp(s, me);
  const off = (password) =>
    me.post("/security/two-factor/disable", { password });
  assert.equal((await off("wrong-one")).status, 403);
  assert.equal((await state()).method, "TOTP");
  assert.equal((await off(PASSWORD)).status, 200);
  assert.deepEqual(
    [await s.db.twoFactor.count(), await s.db.backupCode.count()],
    [0, 0],
  );
  assert.equal((await s.browser().login("ali")).status, 200);
});

test("[005-AC15] old method works until the new one is confirmed, then only the new one", async () => {
  const old = await enableTotp(s, me);
  s.wait(60);
  await start("EMAIL");
  const before = s.browser();
  await before.login("ali");
  assert.equal(
    (
      await before.post("/auth/two-factor", {
        code: phoneCode(old.secret, s.now()),
      })
    ).status,
    200,
  );
  const { body } = await confirm(s.codeFor(MAIL));
  assert.equal(
    body.backupCodes.filter((code) => old.codes.includes(code)).length,
    0,
  );
  s.wait(61);
  const later = s.browser();
  assert.equal((await later.login("ali")).body.method, "EMAIL");
  assert.equal(
    (
      await later.post("/auth/two-factor", {
        code: phoneCode(old.secret, s.now()),
      })
    ).status,
    400,
  );
  assert.equal(
    (await later.post("/auth/two-factor", { backupCode: old.codes[0] })).status,
    400,
  );
  assert.equal(
    (await later.post("/auth/two-factor", { backupCode: body.backupCodes[0] }))
      .status,
    200,
  );
});

test("[005-AC16] new backup codes replace the old ones", async () => {
  const renew = (password = PASSWORD) =>
    me.post("/security/two-factor/backup-codes", { password });
  assert.equal((await renew()).status, 409, "2FA is off");
  const { codes } = await enableTotp(s, me);
  assert.equal((await renew("wrong-one")).status, 403);
  const { body } = await renew();
  assert.equal(new Set([...codes, ...body.backupCodes]).size, 16);
  const browser = s.browser();
  await browser.login("ali");
  assert.equal(
    (await browser.post("/auth/two-factor", { backupCode: codes[0] })).status,
    400,
  );
  assert.equal(
    (
      await browser.post("/auth/two-factor", {
        backupCode: body.backupCodes[7],
      })
    ).status,
    200,
  );
});

test("[005-AC9] five wrong passwords block every settings action, but not login", async () => {
  const actions = [
    ["/security/password", { newPassword: "nav-parol" }],
    ["/security/two-factor", { method: "EMAIL" }],
    ["/security/two-factor/disable", {}],
    ["/security/two-factor/backup-codes", {}],
    ["/security/deactivate", {}],
    ["/security/delete", {}],
    ["/settings/export", {}],
  ];
  const tryAll = async (password, list = actions) => {
    const codes = [];
    for (const [path, body] of list)
      codes.push((await me.post(path, { ...body, password })).body.code);
    return codes;
  };
  assert.deepEqual(await tryAll("wrong-one"), [
    ...Array(4).fill("PASSWORD_WRONG"),
    ...Array(3).fill("TOO_MANY_ATTEMPTS"),
  ]);
  assert.deepEqual(await tryAll(PASSWORD), Array(7).fill("TOO_MANY_ATTEMPTS"));
  assert.equal((await s.browser().login("ali")).status, 200);
  s.wait(61);
  for (let i = 0; i < 4; i += 1) await tryAll("wrong-one", [actions[2]]);
  const { body } = await me.post("/security/two-factor/disable", {
    password: "wrong-one",
  });
  assert.equal(body.retryAfterSeconds, 120);
  assert.equal(
    (await me.post("/security/deactivate", {})).body.fieldErrors.password.code,
    "REQUIRED",
  );
  const row = await s.db.account.findUnique({ where: { id: ali.id } });
  assert.equal(row.state, "ACTIVE");
});
