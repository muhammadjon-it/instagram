import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { makeAccount, openTestDb } from "../helpers/env.js";

let db;
before(async () => {
  db = await openTestDb();
});
after(() => db?.$disconnect());

test("[002-AC8] database refuses a username or email with capital letters", async () => {
  await makeAccount(db, "ali");
  const row = (username, email) => ({
    data: { username, email, passwordHash: "x" },
  });
  await assert.rejects(
    db.account.create(row("Ali", "other@example.test")),
    /Account_username_lowercase/,
  );
  await assert.rejects(
    db.account.create(row("other", "Ali@example.test")),
    /Account_email_lowercase/,
  );
  assert.equal(await db.account.count(), 1);
});

test("[002-AC31] account keeps the birth date as a day, and old accounts may have none", async () => {
  const old = await makeAccount(db, "old");
  assert.equal(old.birthDate, null);
  const { birthDate } = await db.account.update({
    where: { id: old.id },
    data: { birthDate: new Date("2010-05-07") },
  });
  assert.equal(birthDate.toISOString(), "2010-05-07T00:00:00.000Z");
});

test("[002-AC10] session is found by its token hash and disappears with the account", async () => {
  const { id: accountId } = await makeAccount(db, "session_owner");
  await db.session.create({ data: { tokenHash: "hash-1", accountId } });
  const session = await db.session.findUnique({
    where: { tokenHash: "hash-1" },
  });
  assert.equal(session.accountId, accountId);
  assert.ok(session.lastSeenAt instanceof Date);
  await assert.rejects(
    db.session.create({ data: { tokenHash: "hash-1", accountId } }),
    { code: "P2002" },
  );
  await db.account.delete({ where: { id: accountId } });
  assert.equal(await db.session.count(), 0);
});

test("[002-AC4] email challenge belongs to one browser token and starts without a code", async () => {
  const data = {
    purpose: "SIGNUP",
    tokenHash: "browser-1",
    email: "new@example.test",
    payload: { username: "new" },
  };
  const row = await db.emailChallenge.create({ data });
  assert.deepEqual(
    [row.attempts, row.codeHash, row.codeExpiresAt, row.usedAt, row.nextCodeAt],
    [0, null, null, null, null],
  );
  await assert.rejects(db.emailChallenge.create({ data }), { code: "P2002" });
});

test("[002-AC12] login failures are counted once per name and address", async () => {
  const data = { usernameKey: "u", addressKey: "a" };
  const row = await db.loginThrottle.create({ data });
  assert.deepEqual([row.failures, row.blockedUntil], [0, null]);
  await assert.rejects(db.loginThrottle.create({ data }), { code: "P2002" });
  await db.loginThrottle.create({ data: { ...data, addressKey: "b" } });
});
