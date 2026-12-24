import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { makeAccount, openTestDb } from "../helpers/env.js";

let db;
before(async () => {
  db = await openTestDb();
});
after(() => db?.$disconnect());

test("[005-AC25] [005-AC42] old accounts stay active, light and without a time zone", async () => {
  const { id, state, deleteAt } = await makeAccount(db, "ali");
  assert.deepEqual([state, deleteAt], ["ACTIVE", null]);
  const profile = await db.profile.findUnique({ where: { accountId: id } });
  assert.deepEqual(
    [
      profile.theme,
      profile.timeZone,
      profile.activeStatus,
      profile.mutedNotifications,
    ],
    ["LIGHT", null, true, []],
  );
});

test("[005-AC12] [005-AC13] one second step per account; codes and tickets go with it", async () => {
  const { id: accountId } = await makeAccount(db, "vali");
  await db.twoFactor.create({ data: { accountId, method: "EMAIL" } });
  await assert.rejects(
    db.twoFactor.create({ data: { accountId, method: "TOTP" } }),
    { code: "P2002" },
  );
  await db.backupCode.create({ data: { accountId, codeHash: "h" } });
  await db.authTicket.create({
    data: {
      tokenHash: "t",
      accountId,
      purpose: "SETUP",
      payload: {},
      expiresAt: new Date(),
    },
  });
  await db.account.delete({ where: { id: accountId } });
  assert.deepEqual(
    [
      await db.twoFactor.count(),
      await db.backupCode.count(),
      await db.authTicket.count(),
    ],
    [0, 0, 0],
  );
});
