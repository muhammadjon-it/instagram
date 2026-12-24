import { appError, tooMany } from "../utils/errors.js";
import { toAccount } from "./account.js";
import { hashPassword, verifyPassword } from "./password.js";
import { createSession, endSession } from "./sessions.js";
import { createThrottle } from "./throttle.js";

// Барои номи вуҷуднадошта низ парол ҳисоб мешавад, то вақти ҷавоб номро фош накунад.
const nobody = hashPassword("nobody");

export function createLoginService({ db, now }) {
  const throttle = createThrottle({ db, now });
  return {
    async login({ username, password, address, userAgent, oldToken }) {
      const missing = Object.entries({ username, password }).filter(
        ([, value]) => typeof value !== "string" || !value.trim(),
      );
      if (missing.length)
        throw appError(
          400,
          "VALIDATION_FAILED",
          Object.fromEntries(
            missing.map(([field]) => [field, { code: "REQUIRED" }]),
          ),
        );
      const name = username.trim().toLowerCase();
      const blockedFor = await throttle.count(name, address);
      const row = await db.account.findFirst({
        where: { username: name },
        include: { profile: true },
      });
      const right = await verifyPassword(
        password,
        row?.passwordHash ?? (await nobody),
      );
      if (!row || !right)
        throw blockedFor
          ? tooMany("TOO_MANY_ATTEMPTS", blockedFor)
          : appError(401, "INVALID_CREDENTIALS");
      await throttle.reset(name, address);
      await endSession(db, oldToken);
      const session = await createSession(db, {
        accountId: row.id,
        userAgent,
        now: now(),
      });
      return { account: toAccount(row, row.id), session };
    },
  };
}
