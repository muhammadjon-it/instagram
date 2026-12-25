import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { io } from "socket.io-client";
import { authenticate } from "../../src/middleware/auth.js";
import { hashPassword } from "../../src/services/password.js";
import { createSession } from "../../src/services/sessions.js";
import { createWebServer } from "../../../client/server.mjs";
import { startStack } from "../helpers/env.js";

const ORIGIN = "http://localhost:3000";
const DAY = 24 * 60 * 60 * 1000;
let s;
let ali;
let web;
let clock = new Date("2026-12-24T12:00:00Z");
const open = new Set();
before(async () => {
  s = await startStack({ authenticate, now: () => clock, liveCheckMs: 1000 });
  ali = await s.db.account.create({
    data: {
      username: "ali",
      email: "ali@example.test",
      passwordHash: await hashPassword("gulu-bulbul"),
      profile: { create: {} },
    },
  });
  web = createWebServer({
    apiUrl: s.base,
    handlePage: (req, res) => res.end(),
  });
  await new Promise((resolve) => web.listen(0, "127.0.0.1", resolve));
});
after(async () => {
  for (const socket of open) socket.close();
  web?.close();
  web?.closeAllConnections();
  await s?.close();
});

const signIn = async () =>
  `ig_session=${await createSession(s.db, { accountId: ali.id, now: clock })}`;
// Мисли браузер: тавассути сервери веб, бо cookie ва Origin.
function connect(cookie, origin = ORIGIN) {
  const socket = io(`http://127.0.0.1:${web.address().port}`, {
    path: "/api/socket",
    transports: ["websocket"],
    reconnection: false,
    forceNew: true,
    extraHeaders: { ...(cookie ? { cookie } : {}), origin },
  });
  open.add(socket);
  return socket;
}
const event = (socket, name) =>
  once(socket, name, { signal: AbortSignal.timeout(5000) });
const post = (path, cookie, body = {}) =>
  s.call(null, "POST", path, body, { cookie });
const owners = async () =>
  (await s.live.io.fetchSockets()).map((socket) => socket.data.accountId);

test("[002-AC39] socket belongs to the session and closes with it", async () => {
  const [phone, laptop] = [await signIn(), await signIn()];
  const [first, second] = [connect(phone), connect(laptop)];
  await Promise.all([event(first, "connect"), event(second, "connect")]);
  assert.deepEqual(await owners(), [ali.id, ali.id]);
  const closed = event(first, "disconnect");
  assert.equal((await post("/api/auth/logout", phone)).status, 200);
  await closed;
  assert.equal(second.connected, true, "other session stays");
  second.close();
});

test("[002-AC39] new login in the same browser closes the old socket", async () => {
  const cookie = await signIn();
  const socket = connect(cookie);
  await event(socket, "connect");
  const closed = event(socket, "disconnect");
  const { status } = await post("/api/auth/login", cookie, {
    username: "ali",
    password: "gulu-bulbul",
  });
  assert.equal(status, 200);
  // Дарҳол, на бо санҷиши даврӣ.
  assert.deepEqual(await owners(), []);
  await closed;
});

test("[002-AC39] socket without a session is refused", async () => {
  for (const cookie of [null, "ig_session=unknown"]) {
    const socket = connect(cookie);
    const [error] = await event(socket, "connect_error");
    assert.equal(error.message, "UNAUTHENTICATED");
  }
});

test("[002-AC39] expired or deleted session loses its socket", async () => {
  const deleted = connect(await signIn());
  await event(deleted, "connect");
  let closed = event(deleted, "disconnect");
  await s.db.session.deleteMany();
  await closed;

  const expired = connect(await signIn());
  await event(expired, "connect");
  closed = event(expired, "disconnect");
  clock = new Date(clock.getTime() + 366 * DAY);
  await closed;
});

test("[002-AC40] live connection from a foreign site is refused", async () => {
  const cookie = await signIn();
  for (const origin of ["https://evil.test", "null", `${ORIGIN}.evil.test`]) {
    const socket = connect(cookie, origin);
    await event(socket, "connect_error");
    assert.equal(socket.connected, false, origin);
  }
  assert.deepEqual(await owners(), []);
});
