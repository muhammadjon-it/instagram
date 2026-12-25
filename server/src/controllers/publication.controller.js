import { readPublication } from "../services/publication.js";
import { ok } from "../utils/respond.js";

export const getPublication = async ({ db, actorId, params }) =>
  ok(await readPublication(db, params.id, actorId));
