import crypto from "node:crypto";
import { authenticate } from "../../src/middleware/auth.js";
import { hashPassword } from "../../src/services/password.js";
import { startStack } from "./env.js";

export const PASSWORD = "gulu-bulbul";
export const TOTP_KEY = Buffer.alloc(32, 7);
const passwordHash = hashPassword(PASSWORD);

// Сервер бо сессияи воқеӣ ва соати сунъӣ.
export async function startSite(config = { totpKey: TOTP_KEY }, options = {}) {
  let clock = new Date("2026-12-24T12:00:00Z");
  const s = await startStack({
    authenticate,
    now: () => clock,
    config,
    liveCheckMs: 3_600_000,
    ...options,
  });
  const site = {
    ...s,
    now: () => clock,
    wait: (seconds) => {
      clock = new Date(clock.getTime() + seconds * 1000);
    },
    async reset() {
      clock = new Date("2026-12-24T12:00:00Z");
      s.mails.length = 0;
      await s.db.$executeRawUnsafe(
        'TRUNCATE "Account", "Conversation", "EmailChallenge", "LoginThrottle" CASCADE',
      );
    },
    account: async (username, data = {}) =>
      s.db.account.create({
        data: {
          username,
          email: `${username}@example.test`,
          passwordHash: await passwordHash,
          profile: { create: { language: "en" } },
          ...data,
        },
      }),
    codeFor: (email) =>
      s.mails
        .filter((mail) => mail.to === email)
        .at(-1)
        .text.match(/\d{6}/)[0],
    // Браузер бо cookie-ҳои худ.
    browser(from = "203.0.113.7", userAgent = "") {
      const jar = new Map();
      const send = async (method, path, body) => {
        const answer = await s.call(null, method, `/api${path}`, body, {
          cookie: [...jar].map(([key, value]) => `${key}=${value}`).join("; "),
          "x-forwarded-for": from,
          "user-agent": userAgent,
        });
        for (const line of answer.cookies) {
          const [pair] = line.split(";");
          const at = pair.indexOf("=");
          const [name, value] = [pair.slice(0, at), pair.slice(at + 1)];
          if (value) jar.set(name, value);
          else jar.delete(name);
        }
        return answer;
      };
      return {
        jar,
        get: (path) => send("GET", path),
        post: (path, body = {}) => send("POST", path, body),
        patch: (path, body) => send("PATCH", path, body),
        del: (path) => send("DELETE", path),
        login: (username, password = PASSWORD, extra = {}) =>
          send("POST", "/auth/login", { username, password, ...extra }),
      };
    },
  };
  return site;
}

// Барномаи Authenticator-и телефон, ҷудо аз коди сервер.
export function phoneCode(base32, date) {
  const bits = [...base32]
    .map((c) =>
      "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"
        .indexOf(c)
        .toString(2)
        .padStart(5, "0"),
    )
    .join("");
  const key = Buffer.from(bits.match(/.{8}/g).map((byte) => parseInt(byte, 2)));
  const counter = Buffer.alloc(8);
  counter.writeUInt32BE(Math.floor(date.getTime() / 30_000), 4);
  const mac = crypto.createHmac("sha1", key).update(counter).digest();
  const at = mac[19] & 15;
  return String((mac.readUInt32BE(at) & 0x7fffffff) % 1_000_000).padStart(
    6,
    "0",
  );
}

export async function enableTotp(site, browser, password = PASSWORD) {
  const { body } = await browser.post("/security/two-factor", {
    password,
    method: "TOTP",
  });
  const done = await browser.post("/security/two-factor/confirm", {
    code: phoneCode(body.secret, site.now()),
  });
  return { secret: body.secret, codes: done.body.backupCodes };
}
export async function enableEmail(site, browser, email) {
  await browser.post("/security/two-factor", {
    password: PASSWORD,
    method: "EMAIL",
  });
  const done = await browser.post("/security/two-factor/confirm", {
    code: site.codeFor(email),
  });
  return done.body.backupCodes;
}
