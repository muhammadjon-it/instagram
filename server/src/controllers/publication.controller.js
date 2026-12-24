import { createPublication, readPublication } from "../services/publication.js";
import { ok } from "../utils/respond.js";

// model: 'post', 'story' ё 'reel'. Танҳо пост якчанд файл дорад.
export const publish =
  (model) =>
  async ({ db, actorId, body }) =>
    ok(
      await createPublication(db, model, actorId, {
        mediaIds: model === "post" ? body.mediaIds : [body.mediaId],
        caption: body.caption,
      }),
      201,
    );

export const getPublication =
  (model) =>
  async ({ db, actorId, params }) =>
    ok(await readPublication(db, model, params.id, actorId));
