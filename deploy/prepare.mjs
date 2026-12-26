// Дар охири build дар Render: ҷадвалҳои база ва оҳангҳои худи лоиҳа. Аккаунтҳои санҷишӣ ба интернет намераванд.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL лозим аст");
const prisma = (args, input) => {
  const { status } = spawnSync(
    process.execPath,
    ["node_modules/prisma/build/index.js", ...args],
    { input, stdio: [input ? "pipe" : "ignore", "inherit", "inherit"] },
  );
  if (status !== 0) process.exit(status ?? 1);
};
prisma(["migrate", "deploy"]);
const seed = readFileSync("prisma/seed.sql", "utf8");
const start = seed.indexOf('INSERT INTO "Audio"');
if (start < 0) throw new Error("Дар prisma/seed.sql оҳангҳо ёфт нашуданд");
prisma(
  ["db", "execute", "--stdin", "--schema", "prisma/schema.prisma"],
  seed.slice(start),
);
