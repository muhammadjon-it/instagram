import { pipeline as pipe } from 'node:stream/promises';
import express from 'express';
import { appError, dbUnavailable, errorBody, notFound, toAppError } from './http/errors.js';
import { requestFingerprint, runIdempotent } from './http/idempotency.js';
import { createSafeLogger } from './http/logger.js';
import { coreRoutes } from './http/routes.js';
import { authenticate as sessionAuthenticate } from './auth/authenticate.js';
import { moduleRoutes } from './modules/index.js';

const MAX_JSON_BYTES = 1_000_000;
const parseJson = express.json({ limit: MAX_JSON_BYTES, type: () => true });

function readJson(req, res, next) {
  parseJson(req, res, (error) => {
    if (error) return next(error.type === 'entity.too.large' ? appError(413, 'BODY_TOO_LARGE') : appError(400, 'INVALID_JSON'));
    if (Array.isArray(req.body)) return next(appError(400, 'INVALID_JSON'));
    next();
  });
}

async function respond(req, res, { statusCode, headers = {}, body, stream }) {
  // Агар бадани дархост то охир хонда нашуда бошад, пайваст дубора истифода намешавад.
  if (!req.complete) res.set('connection', 'close');
  res.status(statusCode).set(headers);
  if (stream) await pipe(stream, res);
  else res.json(body);
}

// Барномаи Express. Route: { method, path: '/api/profiles/:id', handler({ db, params, query, body, headers, actorId }) => ({ statusCode, body }) }
// Агар ду route мувофиқ оянд, аввалинаш кор мекунад: '/x/me'-ро пеш аз '/x/:id' нависед.
// Ҳар route сессия мехоҳад. Танҳо route-и дорои `public: true` бе сессия кор мекунад.
export function createApp({ db, routes = moduleRoutes, authenticate = sessionAuthenticate, logger = createSafeLogger(), ...deps } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.disable('etag');
  app.enable('case sensitive routing');
  app.enable('strict routing');
  // Калиди такрорӣ дар query сатр мемонад, на массив.
  app.set('query parser', (search) => Object.fromEntries(new URLSearchParams(search ?? '')));

  app.get('/health', (req, res) => respond(req, res, { statusCode: 200, body: { ok: true } }));
  app.use((req, res, next) => next(db ? undefined : dbUnavailable()));

  for (const route of [...routes, ...coreRoutes]) {
    app[route.method.toLowerCase()](route.path, ...(route.rawBody ? [] : [readJson]), async (req, res) => {
      const { headers } = req;
      const body = req.body ?? {};
      const actorId = await authenticate(headers);
      if (!actorId && !route.public) throw appError(401, 'UNAUTHENTICATED');
      const effects = [];
      const call = (client) => route.handler({
        ...deps, db: client, params: { ...req.params }, query: req.query, body, headers, actorId,
        stream: route.rawBody ? req : undefined, afterCommit: (fn) => effects.push(fn),
      });
      const key = headers['idempotency-key'];
      // Сохтани мавод калид мехоҳад, вагарна ду пахши зуд ду нашр месозад.
      if (route.requireKey && key === undefined) throw appError(400, 'IDEMPOTENCY_KEY_REQUIRED', { idempotencyKey: { code: 'REQUIRED' } });
      const once = key !== undefined && actorId && route.method !== 'GET' && route.idempotent !== false && !route.rawBody;
      const result = once
        ? await runIdempotent({ db, accountId: actorId, key, fingerprint: requestFingerprint({ method: route.method, path: req.path, body }), operation: call })
        : await call(db);
      for (const effect of effects) effect();
      await respond(req, res, result);
    });
  }

  app.use((req, res, next) => next(notFound()));

  // Чор аргумент лозим аст: Express танҳо ҳамин хел онро коркарди хато мешуморад.
  app.use(async (error, req, res, next) => {
    if (res.headersSent || res.destroyed) {
      logger.error('response.failed', { errorName: error?.name, errorCode: error?.code });
      return res.destroy();
    }
    // %-рамзи вайрон дар суроға: чунин саҳифа нест.
    const known = error instanceof URIError ? notFound() : toAppError(error);
    const body = errorBody(known);
    if (known.statusCode >= 500) logger.error('request.failed', { method: req.method, requestId: body.requestId, code: known.code, errorName: error?.name, errorCode: error?.code });
    await respond(req, res, { statusCode: known.statusCode, body });
  });
  return app;
}
