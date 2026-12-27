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
