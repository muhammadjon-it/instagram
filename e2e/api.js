// Сервери API барои санҷиши браузер: базаи алоҳида бо аккаунтҳои prisma/seed.sql.
import { execFileSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";
import { localDatabaseUrl } from "../prisma/local.mjs";
import { loadConfig } from "../server/src/config.js";
import { createMailer } from "../server/src/mail/mailer.js";
import { createSms } from "../server/src/sms/sms.js";
import { DATABASE, OUTBOX } from "./slot.js";
import { createStack } from "../server/src/server.js";

const url = new URL(localDatabaseUrl());
url.pathname += DATABASE;
execFileSync(process.execPath, ["prisma/setup-local.mjs"], {
  env: { ...process.env, LOCAL_DATABASE_URL: url.href },
});
const db = new PrismaClient({ datasources: { db: { url: url.href } } });
await db.loginThrottle.deleteMany();
await db.session.deleteMany();
await db.emailChallenge.deleteMany();
await db.smsSend.deleteMany();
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

// Паёмҳо ба OUTBOX навишта мешаванд, Email-и воқеӣ намеравад.
// Барои почтаи fail-... фиристодани якум ноком мешавад.
const outbox = createMailer({ outbox: OUTBOX });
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
// SMS-и воқеӣ аз ин ҷо ҳеҷ гоҳ намеравад. Рақами бо 00 тамомшуда ноком мешавад.
const texts = createSms({ outbox: OUTBOX });
const sms = {
  async send(message) {
    if (message.to.endsWith("00")) throw new Error("SMS is down");
    await texts.send(message);
  },
};
const config = loadConfig({
  ...process.env,
  SMTP_URL: "",
  // Калиди санҷиш, на калиди воқеӣ.
  TOTP_KEY: Buffer.alloc(32, 7).toString("base64"),
});
const { server } = createStack({ db, config, mailer, sms });
server.listen(process.env.PORT);
