// npm run prisma:migrate -- --name номи_тағйир
import { spawnSync } from "node:child_process";
import { localDatabaseUrl } from "./local.mjs";

const { status } = spawnSync(
  process.execPath,
  [
    "node_modules/prisma/build/index.js",
    "migrate",
    "dev",
    ...process.argv.slice(2),
  ],
  {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: localDatabaseUrl() },
  },
);
process.exit(status ?? 1);
