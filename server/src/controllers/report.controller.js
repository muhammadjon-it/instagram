import { createReport } from "../services/report.js";
import { ok } from "../utils/respond.js";

export const addReport = async ({ db, actorId, body }) =>
  ok(await createReport(db, actorId, body), 201);
