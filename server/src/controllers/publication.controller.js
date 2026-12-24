import { createPublication, readPublication } from "../services/publication.js";
import { ok } from "../utils/respond.js";

// model: 'story' ё 'reel'. Пост controller-и худро дорад, танҳо хондан умумӣ аст.
export const publish =
  (model) =>
  async ({ db, actorId, body }) =>
    ok(
      await createPublication(db, model, actorId, {
        mediaId: body.mediaId,
      }),
      201,
    );

export const getPublication =
  (model) =>
  async ({ db, actorId, params }) =>
    ok(await readPublication(db, model, params.id, actorId));
