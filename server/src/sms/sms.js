import crypto from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const URL = "https://api.zudsms.tj/api/v1/send";
const sha256 = (text) => crypto.createHash("sha256").update(text).digest("hex");

// Хидмат SMS-ро аниқ қабул накард: пул сарф нашудааст. Дигар хатоҳо (масалан, таймаут) номуайянанд.
export class SmsRejected extends Error {
  constructor(code, reason) {
    super("SMS_REJECTED");
    this.name = "SmsRejected";
    this.code = code;
    this.reason = reason;
  }
}

// Zud SMS (R-283). Бе калид SMS ба папкаи outbox навишта мешавад ва пул сарф намешавад.
export function createSms({
  sms: { login, key, sender } = {},
  outbox = "./var/outbox",
  nodeEnv,
  request = fetch,
  timeout = 10_000,
} = {}) {
  if (!login || !key || !sender)
    return {
      async send(message) {
        if (nodeEnv === "production") throw new SmsRejected("NOT_CONFIGURED");
        await mkdir(outbox, { recursive: true });
        const name = `${Date.now()}-${crypto.randomUUID()}.json`;
        await writeFile(
          path.join(outbox, name),
          JSON.stringify(message, null, 2),
        );
      },
    };
  return {
    // to: +992XXXXXXXXX
    async send({ to, text }) {
      const phone = to.replace("+", "");
      // Zud SMS танҳо адади мусбати такрорнашавандаро қабул мекунад: вақт ва 3 рақами тасодуфӣ.
      const id = String(Date.now() * 1000 + crypto.randomInt(1000));
      const response = await request(URL, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          from: sender,
          phone_number: phone,
          msg: text,
          login,
          txn_id: id,
          // Худи калид ҳеҷ гоҳ фиристода намешавад, танҳо ҳеши он.
          str_hash: sha256([id, login, sender, phone, key].join(";")),
        }),
        signal: AbortSignal.timeout(timeout),
      });
      const body = await response.json().catch(() => ({}));
      if (response.ok && !body?.error && body?.status !== "error") return;
      const code = body?.error?.code ?? body?.code ?? response.status;
      // Сабаб барои log. Рақами телефон аз он гирифта мешавад.
      const reason = [body?.msg, body?.reason, body?.error?.msg]
        .filter((part) => typeof part === "string")
        .join(" / ")
        .replace(/\d{5,}/g, "***")
        .slice(0, 200);
      throw new SmsRejected(String(code).slice(0, 20), reason);
    },
  };
}
