import crypto from "node:crypto";
import { lock } from "../db/lock.js";
import { tooMany } from "../utils/errors.js";
import { network } from "../services/throttle.js";

const DAY = 24 * 60 * 60_000;
// Дар 24 соат. SMS пулакӣ аст: бе ин ҳадҳо каси бегона метавонад тамоми бастаро сарф кунад.
export const LIMITS = { phoneKey: 3, addressKey: 10, all: 50 };
const hash = (value) => crypto.createHash("sha256").update(value).digest("hex");

export function createSmsLimits({ db, now }) {
  return {
    // Пеш аз фиристодан ҷой мегирад, то дархостҳои ҳамзамон аз ҳад нагузаранд.
    take: (phone, address = "") =>
      db.$transaction(async (tx) => {
        await lock(tx, "sms");
        const at = now();
        await tx.smsSend.deleteMany({
          where: { createdAt: { lte: new Date(at - DAY) } },
        });
        const keys = {
          phoneKey: hash(phone),
          addressKey: hash(network(address)),
        };
        for (const [name, limit] of Object.entries(LIMITS)) {
          const [oldest] = await tx.smsSend.findMany({
            where: name === "all" ? {} : { [name]: keys[name] },
            orderBy: { createdAt: "desc" },
            skip: limit - 1,
            take: 1,
          });
          if (oldest)
            throw tooMany(
              "SMS_LIMIT",
              Math.ceil((+oldest.createdAt + DAY - at) / 1000),
            );
        }
        const row = await tx.smsSend.create({
          data: { ...keys, createdAt: at },
        });
        return row.id;
      }),
    giveBack: (id) => db.smsSend.deleteMany({ where: { id } }),
  };
}
