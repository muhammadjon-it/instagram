import { readSession } from "../services/sessions.js";
import { readCookie } from "../utils/cookies.js";
import { appError } from "../utils/errors.js";

// { accountId, sessionId } ё null
export const authenticate = (headers, { db, now }) =>
  readSession(db, readCookie(headers, "ig_session"), now());

// Пас аз ин middleware танҳо корбари воридшуда мегузарад, ва ID-и ӯ дар req.actorId аст.
export async function requireAuth(req, res, next) {
  const { db, deps, authenticate: check } = req.app.locals;
  const session = await check(req.headers, { db, now: deps.now });
  if (!session) return next(appError(401, "UNAUTHENTICATED"));
  req.actorId = session.accountId;
  next();
}
