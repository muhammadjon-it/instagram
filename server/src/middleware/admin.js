import { forbidden } from "../utils/errors.js";

// Баъди requireAuth. Нақш дар ҳар дархост аз база хонда мешавад: бекор кардан фавран таъсир мекунад (043-AC1).
export async function requireAdmin(req, res, next) {
  const row = await req.app.locals.db.account.findUnique({
    where: { id: req.actorId },
    select: { role: true, state: true },
  });
  if (row?.role !== "ADMIN" || row.state !== "ACTIVE") return next(forbidden());
  next();
}

// Admin корбари оддӣ нест: ғайр аз панел танҳо акси профилҳоро мегирад, чизе нашр ё навишта наметавонад (043-AC17).
export async function keepAdminOut(req, res, next) {
  if (/^\/admin(\/|$)/i.test(req.path)) return next();
  if (req.method === "GET" && /^\/media\//i.test(req.path)) return next();
  if (await isAdmin(req.app.locals.db, req.actorId)) return next(forbidden());
  next();
}

export const isAdmin = async (db, id) =>
  (await db.account.findUnique({ where: { id }, select: { role: true } }))
    ?.role === "ADMIN";
