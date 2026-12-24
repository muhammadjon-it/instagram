// npm run db:local — базаро месозад, ҳамаи migration-ҳо ва маълумоти санҷиширо мегузорад.
import { spawnSync } from "node:child_process";
import { localDatabaseUrl } from "./local.mjs";

const env = { ...process.env, DATABASE_URL: localDatabaseUrl() };
for (const args of [
  ["migrate", "deploy"],
  [
    "db",
    "execute",
    "--file",
    "prisma/seed.sql",
    "--schema",
    "prisma/schema.prisma",
  ],
]) {
  const { status } = spawnSync(
    process.execPath,
    ["node_modules/prisma/build/index.js", ...args],
    { stdio: "inherit", env },
  );
  if (status !== 0) process.exit(status ?? 1);
}
console.log("Базаи локалӣ тайёр аст. Вуруд: ali, vali ё madina");
