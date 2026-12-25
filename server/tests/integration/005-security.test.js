import test, { after, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { io as connect } from "socket.io-client";
import { enableTotp, PASSWORD, startSite } from "../helpers/browser.js";

const NEW = "nav-parol-2026";
const CHROME =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";
const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
let s;
let me;
let phone;
before(async () => {
  s = await startSite();
});
after(() => s?.close());
beforeEach(async () => {
  await s.reset();
  await s.account("ali");
  await s.account("vali");
  me = s.browser(undefined, CHROME);
  phone = s.browser(undefined, IPHONE);
  await me.login("ali");
  s.wait(60);
  await phone.login("ali");
});
const alive = async (browser) => (await browser.get("/auth/me")).status === 200;
const change = (body) =>
  me.post("/security/password", {
    password: PASSWORD,
    newPassword: NEW,
    ...body,
  });
const sessions = async (browser) =>
  (await browser.get("/security/sessions")).body.sessions;

async function openLive(browser) {
  const socket = connect(s.base, {
    path: "/api/socket",
    transports: ["websocket"],
    reconnection: false,
    extraHeaders: { cookie: `ig_session=${browser.jar.get("ig_session")}` },
  });
  await new Promise((resolve, reject) => {
    socket.on("connect", resolve);
    socket.on("connect_error", reject);
  });
  const closed = new Promise((resolve) => socket.on("disconnect", resolve));
  // Санҷиши сервер баъди пайвастшавӣ тамом шавад.
  await new Promise((resolve) => setTimeout(resolve, 50));
  return { socket, closed };
}

test("[005-AC7] password changes and the sessions stay", async () => {
  for (const [newPassword, code] of [
    ["123", "TOO_SHORT"],
    ["password", "COMMON"],
    [undefined, "REQUIRED"],
  ]) {
    const { status, body } = await change({ newPassword });
    assert.deepEqual([status, body.fieldErrors.newPassword.code], [400, code]);
  }
  assert.equal((await change()).status, 200);
  assert.deepEqual([await alive(me), await alive(phone)], [true, true]);
  assert.equal((await s.browser().login("ali")).status, 401);
  assert.equal((await s.browser().login("ali", NEW)).status, 200);
});

test("[005-AC8] log out everywhere closes every session and live connection", async () => {
  const lines = [await openLive(me), await openLive(phone)];
  const vali = s.browser();
  await vali.login("vali");
  const result = await change({ logoutAll: true });
  assert.equal(result.status, 200);
  assert.ok(!me.jar.has("ig_session"));
  await Promise.all(lines.map((line) => line.closed));
  assert.deepEqual(
    [await alive(me), await alive(phone), await alive(vali)],
    [false, false, true],
  );
  assert.equal(await s.db.session.count(), 1);
});

test("[005-AC7] a half-finished login with the old password cannot continue", async () => {
  const { codes } = await enableTotp(s, me);
  const half = s.browser();
  await half.login("ali");
  await change();
  assert.equal(
    (await half.post("/auth/two-factor", { backupCode: codes[0] })).status,
    401,
  );
});

test("[005-AC29] own sessions show browser, system and times, without the token", async () => {
  await s.browser().login("vali");
  const list = await sessions(me);
  assert.deepEqual(
    list.map((x) => [x.browser, x.system, x.current]),
    [
      ["Chrome", "Windows", true],
      ["Safari", "iOS", false],
    ],
  );
  assert.equal(list[0].createdAt, "2026-12-24T12:00:00.000Z");
  assert.ok(list[1].lastSeenAt);
  const text = JSON.stringify(list);
  for (const browser of [me, phone])
    assert.ok(!text.includes(browser.jar.get("ig_session")));
});

test("[005-AC30] one session is closed with its connection, a foreign one is not", async () => {
  const { closed } = await openLive(phone);
  const mine = await openLive(me);
  const [current, other] = await sessions(me);
  const vali = s.browser();
  await vali.login("vali");
  assert.equal((await vali.del(`/security/sessions/${other.id}`)).status, 404);
  assert.equal(await alive(phone), true);
  assert.equal((await me.del(`/security/sessions/${other.id}`)).status, 200);
  await closed;
  assert.deepEqual([await alive(phone), await alive(me)], [false, true]);
  assert.equal(mine.socket.connected, true);
  mine.socket.disconnect();
  assert.equal((await sessions(me))[0].id, current.id);
});

test("[005-AC48] every address refuses a guest and gives only the own account", async () => {
  const list = [
    ["GET", "/settings"],
    ["PATCH", "/settings"],
    ["POST", "/settings/problems"],
    ["POST", "/settings/export"],
    ["GET", "/settings/export/1"],
    ["GET", "/security"],
    ["POST", "/security/password"],
    ["POST", "/security/two-factor"],
    ["POST", "/security/two-factor/resend"],
    ["POST", "/security/two-factor/confirm"],
    ["POST", "/security/two-factor/disable"],
    ["POST", "/security/two-factor/backup-codes"],
    ["GET", "/security/sessions"],
    ["DELETE", "/security/sessions/x"],
    ["POST", "/security/deactivate"],
    ["POST", "/security/delete"],
    ["POST", "/security/delete/confirm"],
    ["GET", "/auth/accounts"],
  ];
  const guest = s.browser();
  for (const [method, path] of list) {
    const call = {
      GET: guest.get,
      PATCH: guest.patch,
      POST: guest.post,
      DELETE: guest.del,
    }[method];
    const { status, body } = await call(
      path,
      method === "GET" || method === "DELETE" ? undefined : {},
    );
    assert.deepEqual(
      [status, body.code],
      [401, "UNAUTHENTICATED"],
      `${method} ${path}`,
    );
  }
  // Чиптаҳои архив ва ҳазф ба ҳисоби дигар намегузаранд.
  const vali = s.browser();
  await vali.login("vali");
  await me.post("/settings/export", { password: PASSWORD });
  vali.jar.set("ig_ticket", me.jar.get("ig_ticket"));
  assert.equal((await vali.get("/settings/export/1")).status, 401);
  await me.post("/security/delete", { password: PASSWORD });
  vali.jar.set("ig_ticket", me.jar.get("ig_ticket"));
  assert.equal((await vali.post("/security/delete/confirm")).status, 401);
  assert.equal(await alive(vali), true);
});

test("[005-AC48] passwords, codes, keys and reports are not in logs, answers or tables", async () => {
  const answers = [];
  const keep = async (promise) => {
    const answer = await promise;
    answers.push(JSON.stringify(answer.body));
    return answer;
  };
  const report = "матни махфии шикоят";
  const { secret, codes } = await enableTotp(s, me);
  await keep(me.post("/settings/problems", { text: report }));
  await keep(change());
  await keep(me.get("/security"));
  await keep(me.get("/security/sessions"));
  const half = s.browser();
  await keep(half.login("ali", NEW));
  await keep(half.post("/auth/two-factor", { backupCode: codes[0] }));
  await s.browser().post("/auth/recovery", { login: "vali" });
  const mailed = s.codeFor("vali@example.test");
  const tables = [];
  for (const model of [
    "account",
    "session",
    "twoFactor",
    "backupCode",
    "authTicket",
    "emailChallenge",
    "loginThrottle",
    "idempotencyRecord",
  ])
    tables.push(JSON.stringify(await s.db[model].findMany()));
  const secrets = [
    PASSWORD,
    NEW,
    secret,
    ...codes,
    half.jar.get("ig_session"),
    me.jar.get("ig_session"),
  ];
  const places = {
    logs: s.logs.join("\n"),
    answers: answers.join("\n"),
    tables: tables.join("\n"),
  };
  for (const [name, text] of Object.entries(places))
    for (const value of secrets)
      assert.ok(!text.includes(value), `${name}: ${value}`);
  assert.ok(!places.logs.includes(report));
  assert.ok(!places.logs.includes(mailed));
  assert.ok(!places.tables.includes(`"${mailed}"`));
});
