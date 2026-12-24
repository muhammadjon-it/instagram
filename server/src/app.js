import { appError, dbUnavailable, errorBody, notFound, toAppError } from './http/errors.js';
import { requestFingerprint, runIdempotent } from './http/idempotency.js';
import { createSafeLogger } from './http/logger.js';
import { matchRoute } from './http/router.js';
import { coreRoutes } from './http/routes.js';
import { authenticate as sessionAuthenticate } from './auth/authenticate.js';
import { moduleRoutes } from './modules/index.js';

// Ҳар route сессия мехоҳад. Танҳо route-и дорои `public: true` бе сессия кор мекунад.
export function createApp({ db, routes = moduleRoutes, authenticate = sessionAuthenticate, logger = createSafeLogger(), ...deps } = {}) {
  const all = [...routes, ...coreRoutes];
  return {
    wantsStream: (method, path) => Boolean(matchRoute(all, method, path)?.route.rawBody),
    async inject({ method, path, query = {}, body = {}, headers = {}, stream }) {
      if (method === 'GET' && path === '/health') return { statusCode: 200, body: { ok: true } };
      try {
        if (!db) throw dbUnavailable();
        const match = matchRoute(all, method, path);
        if (!match) throw notFound();
        const { route, params } = match;
        const actorId = await authenticate(headers);
        if (!actorId && !route.public) throw appError(401, 'UNAUTHENTICATED');
        const effects = [];
        const call = (client) => route.handler({ ...deps, db: client, params, query, body, headers, actorId, stream, afterCommit: (fn) => effects.push(fn) });
        const key = headers['idempotency-key'];
        // Сохтани мавод калид мехоҳад, вагарна ду пахши зуд ду нашр месозад.
        if (route.requireKey && key === undefined) throw appError(400, 'IDEMPOTENCY_KEY_REQUIRED', { idempotencyKey: { code: 'REQUIRED' } });
        const once = key !== undefined && actorId && method !== 'GET' && route.idempotent !== false && !route.rawBody;
        const result = once
          ? await runIdempotent({ db, accountId: actorId, key, fingerprint: requestFingerprint({ method, path, body }), operation: call })
          : await call(db);
        for (const effect of effects) effect();
        return result;
      } catch (error) {
        return failure(error, logger, { method });
      }
    },
  };
}

export function failure(error, logger, fields = {}) {
  const known = toAppError(error);
  const body = errorBody(known);
  if (known.statusCode >= 500) logger.error('request.failed', { ...fields, requestId: body.requestId, code: known.code, errorName: error?.name, errorCode: error?.code });
  return { statusCode: known.statusCode, body };
}
