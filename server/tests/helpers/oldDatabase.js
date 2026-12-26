import { execFile } from "node:child_process";
import { cp, mkdtemp, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { PrismaClient } from "@prisma/client";
import { openTestDb, testDatabaseUrl } from "./env.js";

const run = promisify(execFile);
// Ҳар тест базаро ду бор аз сифр месозад: дар санҷиши пурра 60 сония намерасад.
export const SLOW = { timeout: 180_000 };

// База дар ҳолати пеш аз migration-и додашуда сохта мешавад, баъд upgrade() ҳамаи боқимондаро мегузорад.
export async function withOldDatabase(migration, work) {
  const db = await openTestDb();
  const url = new URL(testDatabaseUrl());
  url.pathname = url.pathname.replace(/_test$/, "_old_test");
  const folder = await mkdtemp(path.join(os.tmpdir(), "prisma-old-"));
  const deploy = (schema) =>
    run(
      process.execPath,
      [
        "node_modules/prisma/build/index.js",
        "migrate",
        "deploy",
        "--schema",
        schema,
      ],
      { env: { ...process.env, DATABASE_URL: url.href } },
    );
  const old = new PrismaClient({ datasources: { db: { url: url.href } } });
  const drop = () =>
    db.$executeRawUnsafe(
      `DROP DATABASE IF EXISTS "${url.pathname.slice(1)}" WITH (FORCE)`,
    );
  try {
    await drop();
    await cp("prisma/schema.prisma", path.join(folder, "schema.prisma"));
    await cp("prisma/migrations", path.join(folder, "migrations"), {
      recursive: true,
    });
    for (const name of await readdir("prisma/migrations"))
      if (/^\d/.test(name) && name >= migration)
        await rm(path.join(folder, "migrations", name), { recursive: true });
    await deploy(path.join(folder, "schema.prisma"));
    await work({
      old,
      upgrade: () => deploy("prisma/schema.prisma"),
    });
  } finally {
    await old.$disconnect();
    await drop();
    await db.$disconnect();
    await rm(folder, { recursive: true, force: true });
  }
}
