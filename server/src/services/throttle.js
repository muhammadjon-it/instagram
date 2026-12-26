import crypto from "node:crypto";
import { isIPv6 } from "node:net";
import { lock } from "../db/lock.js";
import { tooMany } from "../utils/errors.js";

const STEP = 5;
const MINUTE = 60_000;
const MAX_BLOCK = 24 * 60 * MINUTE;

const hash = (value) => crypto.createHash("sha256").update(value).digest("hex");

// Як хонадон одатан тамоми /64-и IPv6 дорад, пас танҳо чор қисми аввал ҳисоб мешавад.
export function network(address) {
  if (!isIPv6(address)) return address;
  const [head, tail] = address.split("%")[0].split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const zeros =
    tail === undefined
      ? []
      : Array(Math.max(0, 8 - left.length - right.length)).fill("0");
  return [...left, ...zeros, ...right]
    .slice(0, 4)
    .map((part) => parseInt(part, 16).toString(16))
    .join(":");
}

export function createThrottle({ db, now }) {
  const keys = (username, address) => ({
    usernameKey: hash(username),
    addressKey: hash(network(address)),
  });
  return {
    // Манъи ҷорӣ бе ҳисоб кардани кӯшиш.
    async check(username, address) {
      const row = await db.loginThrottle.findUnique({
        where: { usernameKey_addressKey: keys(username, address) },
      });
      const left = row?.blockedUntil ? row.blockedUntil - now() : 0;
      if (left > 0) throw tooMany("TOO_MANY_ATTEMPTS", Math.ceil(left / 1000));
    },
    // Кӯшишро пеш аз санҷиши парол мешуморад, то тахминҳои ҳамзамон аз лимит нагузаранд.
    // Агар ин кӯшиш манъро сар кунад, сонияҳои онро бармегардонад.
    count: (username, address) =>
      db.$transaction(async (tx) => {
        const key = keys(username, address);
        const where = { usernameKey_addressKey: key };
        await lock(tx, `login:${key.usernameKey}:${key.addressKey}`);
        const at = now();
        const row = await tx.loginThrottle.findUnique({ where });
        if (row?.blockedUntil > at)
          throw tooMany(
            "TOO_MANY_ATTEMPTS",
            Math.ceil((row.blockedUntil - at) / 1000),
          );
        const failures = (row?.failures ?? 0) + 1;
        const block =
          failures % STEP === 0
            ? Math.min(MINUTE * 2 ** (failures / STEP - 1), MAX_BLOCK)
            : 0;
        const data = {
          failures,
          blockedUntil: block ? new Date(at.getTime() + block) : null,
        };
        await tx.loginThrottle.upsert({
          where,
          create: { ...key, ...data },
          update: data,
        });
        return block / 1000;
      }),
    reset: (username, address) =>
      db.loginThrottle.deleteMany({ where: keys(username, address) }),
    // Аз ҳамаи суроғаҳо: баъди барқарорсозии парол.
    clear: (names, client = db) =>
      client.loginThrottle.deleteMany({
        where: { usernameKey: { in: names.map(hash) } },
      }),
  };
}
