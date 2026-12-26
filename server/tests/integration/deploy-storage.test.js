import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { buffer } from "node:stream/consumers";
import { createDatabaseStorage } from "../../src/media/databaseStorage.js";
import { createPrivateStorage } from "../../src/media/storage.js";
import { makeImage, openTestDb, startStack } from "../helpers/env.js";

let db;
before(async () => {
  db = await openTestDb();
});
after(() => db?.$disconnect());

test("[001-AC6] a file survives an empty disk: it comes back from the database and is deleted from both", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "instagram-deploy-"));
  const storage = createDatabaseStorage(createPrivateStorage({ root }), db);
  const bytes = crypto.randomBytes(2_500_000);
  const file = await storage.temp();
  await writeFile(file, bytes);
  const key = await storage.commit(file);
  await rm(storage.pathOf(key));
  // Ду дархости ҳамзамон якдигарро вайрон намекунанд.
  const [size, part] = await Promise.all([
    storage.size(key),
    storage.read(key, { start: 1_048_570, end: 1_048_590 }),
  ]);
  assert.equal(size, bytes.length);
  assert.deepEqual(
    await buffer(part.stream),
    bytes.subarray(1_048_570, 1_048_591),
  );
  assert.deepEqual(await storage.get(key), bytes);
  await storage.remove(key);
  assert.equal(await db.storedFile.count({ where: { key } }), 0);
  await assert.rejects(() => storage.get(key), { code: "ENOENT" });
});

test("[001-AC6] an uploaded picture is still served after the disk is wiped", async () => {
  const s = await startStack({ db, config: { fileStore: "database" } });
  try {
    await db.account.create({
      data: {
        id: "keeper",
        username: "keeper",
        email: "keeper@example.test",
        passwordHash: "x",
        birthDate: new Date("2000-01-01"),
        profile: { create: { displayName: "K", language: "tg" } },
      },
    });
    const media = await s.upload(
      "keeper",
      "avatar",
      "image/jpeg",
      await makeImage(300, 300),
    );
    const url = `${s.base}/api/media/${media.body?.id ?? media.id}`;
    const headers = { "x-test-user": "keeper" };
    // 409: акс ҳанӯз коркард мешавад.
    let status = 409;
    for (let i = 0; status === 409 && i < 100; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      ({ status } = await fetch(url, { headers }));
    }
    assert.equal(status, 200);
    for (const { key } of await db.storedFile.findMany({
      select: { key: true },
    }))
      await rm(path.join(s.root, key), { force: true });
    assert.equal((await fetch(url, { headers })).status, 200);
  } finally {
    await s.close();
  }
});
