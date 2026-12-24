// Сервери API барои санҷиши браузер: базаи алоҳида бо аккаунтҳои prisma/seed.sql.
import { execFileSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";
import { localDatabaseUrl } from "../prisma/local.mjs";
import { loadConfig } from "../server/src/config.js";
import { createStack } from "../server/src/server.js";

const url = new URL(localDatabaseUrl());
url.pathname += "_e2e_test";
execFileSync(process.execPath, ["prisma/setup-local.mjs"], {
  env: { ...process.env, LOCAL_DATABASE_URL: url.href },
});
const db = new PrismaClient({ datasources: { db: { url: url.href } } });
await db.loginThrottle.deleteMany();
await db.session.deleteMany();

// Санҷиш ҳеҷ гоҳ Email-и воқеӣ намефиристад.
const { server } = createStack({
  db,
  config: loadConfig({ ...process.env, SMTP_URL: "" }),
  mailer: { send: async () => {} },
});
server.listen(process.env.PORT);
