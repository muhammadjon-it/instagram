import crypto from "node:crypto";

export const SESSION_DAYS = 365;
const LIFETIME = SESSION_DAYS * 24 * 60 * 60 * 1000;
// Фаъолият на бо ҳар дархост, балки соате як бор навишта мешавад.
const REFRESH = 60 * 60 * 1000;

const hash = (token) => crypto.createHash("sha256").update(token).digest("hex");

export async function createSession(
  db,
  { accountId, userAgent = null, now = new Date() },
) {
  const token = crypto.randomBytes(32).toString("base64url");
  await db.session.create({
    data: {
      tokenHash: hash(token),
      accountId,
      userAgent: userAgent?.slice(0, 300),
      createdAt: now,
      lastSeenAt: now,
    },
  });
  return token;
}

export async function readSession(db, token, now = new Date()) {
  if (!token) return null;
  const where = { tokenHash: hash(token) };
  const session = await db.session.findUnique({ where });
  if (!session) return null;
  const idle = now - session.lastSeenAt;
  if (idle >= LIFETIME) {
    await db.session.deleteMany({ where });
    return null;
  }
  // updateMany: агар сессия дар ҳамин лаҳза баста шавад, хато намебарояд.
  if (idle >= REFRESH)
    await db.session.updateMany({ where, data: { lastSeenAt: now } });
  return { accountId: session.accountId, sessionId: session.tokenHash };
}

export async function endSession(db, token) {
  if (token) await db.session.deleteMany({ where: { tokenHash: hash(token) } });
}
