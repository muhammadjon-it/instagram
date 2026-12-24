import { visitorAddress } from "../utils/address.js";
import { appError } from "../utils/errors.js";
import { respond } from "../utils/respond.js";
import { requestFingerprint, runIdempotent } from "./idempotency.js";

// Controller-ро ба Express мепайвандад. Controller { db, actorId, params, query, body, headers, ... } мегирад
// ва { statusCode, body } бармегардонад.
// requireKey: сарлавҳаи Idempotency-Key ҳатмист, вагарна ду пахши зуд ду нашр месозад.
// idempotent: false — controller такрорро худаш мешиносад ё бадани хом мехонад.
export const handle =
  (controller, { requireKey = false, idempotent = true } = {}) =>
  async (req, res) => {
    const { db, deps, logger } = req.app.locals;
    const { headers, actorId } = req;
    const body = req.body ?? {};
    const effects = [];
    const call = (client) =>
      controller({
        ...deps,
        logger,
        db: client,
        actorId,
        params: req.params,
        query: req.query,
        body,
        headers,
        address: visitorAddress(req),
        stream: req,
        afterCommit: (fn) => effects.push(fn),
      });
    const key = headers["idempotency-key"];
    if (requireKey && key === undefined)
      throw appError(400, "IDEMPOTENCY_KEY_REQUIRED", {
        idempotencyKey: { code: "REQUIRED" },
      });
    const once =
      idempotent &&
      key !== undefined &&
      actorId &&
      !["GET", "HEAD"].includes(req.method);
    const result = once
      ? await runIdempotent({
          db,
          accountId: actorId,
          key,
          fingerprint: requestFingerprint({
            method: req.method,
            path: req.baseUrl + req.path,
            body,
          }),
          operation: call,
        })
      : await call(db);
    for (const effect of effects) effect();
    await respond(req, res, result);
  };
