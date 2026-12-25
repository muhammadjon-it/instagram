import test, { after, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import {
  enableTotp,
  PASSWORD,
  phoneCode,
  startSite,
} from "../helpers/browser.js";

const NAMES = ["ali", "vali", "sami", "zarina", "karim", "layli"];
let s;
let ids;
let me;
before(async () => {
  s = await startSite();
});
after(() => s?.close());
beforeEach(async () => {
  await s.reset();
  ids = {};
  for (const name of NAMES) ids[name] = (await s.account(name)).id;
  me = s.browser();
  await me.login("ali");
});
const add = (name, password) => me.login(name, password, { add: true });
const current = async () => (await me.get("/auth/me")).body.account?.username;
const list = async () =>
  (await me.get("/auth/accounts")).body.accounts.map((a) => [
    a.username,
    a.current,
    a.active,
  ]);
const goTo = (name) => me.post("/auth/switch", { accountId: ids[name] });

test("[005-AC37] added account opens and the old one stays in the list", async () => {
  assert.equal((await add("vali", "wrong-one")).status, 401);
  assert.equal(await current(), "ali");
  assert.equal((await add("vali")).status, 200);
  assert.deepEqual(await list(), [
    ["vali", true, true],
    ["ali", false, true],
  ]);
});

test("[005-AC37] second step of the added account is required", async () => {
  const phone = s.browser("198.51.100.9");
  await phone.login("vali");
  const { secret } = await enableTotp(s, phone);
  s.wait(60);
  assert.equal((await add("vali")).body.next, "TWO_FACTOR");
  assert.equal(await current(), "ali", "still the old account");
  assert.equal(
    (await me.post("/auth/two-factor", { code: phoneCode(secret, s.now()) }))
      .status,
    200,
  );
  assert.deepEqual(await list(), [
    ["vali", true, true],
    ["ali", false, true],
  ]);
});

const FORM = {
  email: "nav@example.test",
  password: PASSWORD,
  username: "nav",
  birthDate: "2000-01-31",
  displayName: "Нав",
  language: "tg",
};
const create = async (extra) => {
  assert.equal((await me.post("/auth/signup", FORM)).status, 202);
  const code = s.codeFor(FORM.email);
  return me.post("/auth/signup/verify", { code, ...extra });
};

test("[005-AC37] a newly created account opens and the old one stays in the list", async () => {
  assert.equal((await create({ add: true })).status, 201);
  assert.deepEqual(await list(), [
    ["nav", true, true],
    ["ali", false, true],
  ]);
  assert.equal((await goTo("ali")).status, 200);
  assert.equal(await current(), "ali");
});

test("[005-AC37] a sixth account is not created, the code stays usable", async () => {
  for (const name of NAMES.slice(1, 5)) await add(name);
  const sixth = await create({ add: true });
  assert.deepEqual([sixth.status, sixth.body.code], [409, "ACCOUNT_LIMIT"]);
  assert.equal(await s.db.account.count({ where: { username: "nav" } }), 0);
  assert.equal(await current(), "karim");
  await me.post("/auth/logout");
  const code = s.codeFor(FORM.email);
  assert.equal(
    (await me.post("/auth/signup/verify", { code, add: true })).status,
    201,
  );
});

test("[005-AC37] five accounts fit, the sixth is refused, a repeated one is not counted twice", async () => {
  for (const name of NAMES.slice(1, 5))
    assert.equal((await add(name)).status, 200);
  const sixth = await add("layli");
  assert.deepEqual([sixth.status, sixth.body.code], [409, "ACCOUNT_LIMIT"]);
  assert.equal(await current(), "karim");
  assert.equal(
    await s.db.session.count({ where: { accountId: ids.layli } }),
    0,
  );
  assert.equal((await add("ali")).status, 200);
  assert.equal((await list()).length, 5);
  assert.equal(await s.db.session.count({ where: { accountId: ids.ali } }), 1);
});

test("[005-AC38] switching needs no password and gives only the chosen account", async () => {
  await add("vali");
  const { status, body } = await goTo("ali");
  assert.deepEqual([status, body.account.username], [200, "ali"]);
  assert.equal(await current(), "ali");
  assert.equal((await goTo("vali")).status, 200);
  assert.deepEqual(await list(), [
    ["vali", true, true],
    ["ali", false, true],
  ]);
});

test("[005-AC39] a closed session asks for the password, an account never entered is refused", async () => {
  await add("vali");
  assert.equal((await goTo("sami")).status, 403);
  await s.db.session.deleteMany({ where: { accountId: ids.ali } });
  assert.deepEqual(await list(), [
    ["vali", true, true],
    ["ali", false, false],
  ]);
  const closed = await goTo("ali");
  assert.deepEqual(
    [closed.status, closed.body.code],
    [409, "ACCOUNT_SIGNED_OUT"],
  );
  assert.equal(await current(), "vali");
  // Cookie-и дастӣ навишташуда ҳуқуқ намедиҳад.
  me.jar.set("ig_accounts", `${ids.sami}:sami:${me.jar.get("ig_session")}`);
  assert.equal((await goTo("sami")).status, 409);
  assert.equal(await current(), "vali");
  await add("ali");
  assert.equal(await current(), "ali");
});

test("[005-AC40] log out of one opens the next, of all closes everything", async () => {
  await add("vali");
  await add("sami");
  const one = await me.post("/auth/logout");
  assert.equal(one.body.next, "ACCOUNT");
  assert.ok(["ali", "vali"].includes(await current()));
  assert.equal(await s.db.session.count({ where: { accountId: ids.sami } }), 0);
  assert.equal((await list()).length, 2);
  const all = await me.post("/auth/logout", { all: true });
  assert.deepEqual(all.body, { ok: true });
  assert.equal(await s.db.session.count(), 0);
  assert.ok(!me.jar.has("ig_session") && !me.jar.has("ig_accounts"));
});

test("[005-AC40] a closed account is skipped when the current one logs out", async () => {
  await add("vali");
  await s.db.session.deleteMany({ where: { accountId: ids.ali } });
  assert.deepEqual((await me.post("/auth/logout")).body, { ok: true });
  assert.equal((await me.get("/auth/me")).status, 401);
});
