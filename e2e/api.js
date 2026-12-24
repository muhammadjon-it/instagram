// Сервери API барои санҷиши браузер: базаи алоҳида бо аккаунтҳои prisma/seed.sql.
import { execFileSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";
import { localDatabaseUrl } from "../prisma/local.mjs";
import { loadConfig } from "../server/src/config.js";
import { createMailer } from "../server/src/mail/mailer.js";
import { createStack } from "../server/src/server.js";

const url = new URL(localDatabaseUrl());
url.pathname += "_e2e_test";
execFileSync(process.execPath, ["prisma/setup-local.mjs"], {
  env: { ...process.env, LOCAL_DATABASE_URL: url.href },
});
const db = new PrismaClient({ datasources: { db: { url: url.href } } });
await db.loginThrottle.deleteMany();
await db.session.deleteMany();
await db.emailChallenge.deleteMany();
await db.account.deleteMany({
  where: { id: { not: { startsWith: "demo_" } } },
});
for (const [id, language] of [
  ["ali", "tg"],
  ["vali", "ru"],
  ["madina", "en"],
])
  await db.profile.update({
    where: { accountId: `demo_${id}` },
    data: { language },
  });

// Паёмҳо ба var/e2e-outbox навишта мешаванд, Email-и воқеӣ намеравад.
// Барои почтаи fail-... фиристодани якум ноком мешавад.
const outbox = createMailer({ outbox: "var/e2e-outbox" });
const failed = new Set();
const mailer = {
  async send(mail) {
    if (mail.to.startsWith("fail-") && !failed.has(mail.to)) {
      failed.add(mail.to);
      throw new Error("SMTP is down");
    }
    await outbox.send(mail);
  },
};
const config = loadConfig({ ...process.env, SMTP_URL: "" });
const { server } = createStack({ db, config, mailer });
server.listen(process.env.PORT);
