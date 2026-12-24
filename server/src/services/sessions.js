import crypto from "node:crypto";

export const SESSION_DAYS = 365;
const LIFETIME = SESSION_DAYS * 24 * 60 * 60 * 1000;
// Фаъолият на бо ҳар дархост, балки соате як бор навишта мешавад.
const REFRESH = 60 * 60 * 1000;

// ID-и сессия дар база: ҳеши token.
export const sessionId = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

export async function createSession(
  db,
  { accountId, userAgent = null, now = new Date() },
) {
  const token = crypto.randomBytes(32).toString("base64url");
  await db.session.create({
    data: {
      tokenHash: sessionId(token),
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
  const where = { tokenHash: sessionId(token) };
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
  if (token)
    await db.session.deleteMany({ where: { tokenHash: sessionId(token) } });
}

// Ҳамаи сессияҳои ҳисобро мебандад ва ID-ҳои онҳоро медиҳад, то пайвасти зинда низ қатъ шавад.
export async function endSessions(db, accountId) {
  const where = { accountId };
  const rows = await db.session.findMany({
    where,
    select: { tokenHash: true },
  });
  await db.session.deleteMany({ where });
  return rows.map((row) => row.tokenHash);
}

// Кадоме аз ин сессияҳо ҳоло эътибор дорад. Фаъолиятро нав намекунад:
// саҳифаи кушодаи бекор набояд муҳлати 1 солро дароз кунад.
export async function liveSessions(db, ids, now = new Date()) {
  const rows = await db.session.findMany({
    where: {
      tokenHash: { in: ids },
      lastSeenAt: { gt: new Date(now.getTime() - LIFETIME) },
    },
    select: { tokenHash: true },
  });
  return new Set(rows.map((row) => row.tokenHash));
}
