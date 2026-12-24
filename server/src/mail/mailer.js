import crypto from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import nodemailer from "nodemailer";

// Бе SMTP_URL паёмҳо ба папкаи outbox навишта мешаванд, то дар компютери худ бе почта кор кунем.
export function createMailer({
  smtpUrl,
  from,
  outbox = "./var/outbox",
  nodeEnv,
  timeout = 10_000,
}) {
  if (!smtpUrl) {
    if (nodeEnv === "production") throw new Error("SMTP_URL лозим аст");
    return {
      async send(mail) {
        await mkdir(outbox, { recursive: true });
        const name = `${Date.now()}-${crypto.randomUUID()}.json`;
        await writeFile(path.join(outbox, name), JSON.stringify(mail, null, 2));
      },
    };
  }
  const transport = nodemailer.createTransport({
    url: smtpUrl,
    connectionTimeout: timeout,
    greetingTimeout: timeout,
    socketTimeout: timeout,
  });
  return {
    async send({ to, subject, text }) {
      await transport.sendMail({ from, to, subject, text });
    },
  };
}
