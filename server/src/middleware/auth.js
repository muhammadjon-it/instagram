import { appError } from '../utils/errors.js';

// Вазифаи 002 ин ҷо сессияро месанҷад ва ID-и ҳисобро бармегардонад.
// То он вақт ҳеҷ кас ворид ҳисоб намешавад, ва ҳамаи route-ҳо ғайр аз /health баста мемонанд.
export async function authenticate(_headers) {
  return null;
}

// Пас аз ин middleware танҳо корбари воридшуда мегузарад, ва ID-и ӯ дар req.actorId аст.
export async function requireAuth(req, res, next) {
  req.actorId = await req.app.locals.authenticate(req.headers);
  next(req.actorId ? undefined : appError(401, 'UNAUTHENTICATED'));
}
