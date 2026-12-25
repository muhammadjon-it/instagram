import { createBusinessService } from "../services/business.js";
import { createInsightsService } from "../services/insights.js";
import { countProfileView } from "../services/profileView.js";
import { createViewService } from "../services/view.js";
import { ok } from "../utils/respond.js";

export const getBusiness = async ({ db, actorId }) =>
  ok(await createBusinessService(db).get(actorId));
export const openBusiness = async ({ db, actorId, body }) =>
  ok(await createBusinessService(db).open(actorId, body));
export const editBusiness = async ({ db, actorId, body }) =>
  ok(await createBusinessService(db).edit(actorId, body));
export const closeBusiness = async ({ db, actorId }) =>
  ok(await createBusinessService(db).close(actorId));

export const getInsights = async ({ db, actorId, query, now }) =>
  ok(await createInsightsService(db, { now }).summary(actorId, query));
export const getPostsInsights = async ({ db, actorId, query }) =>
  ok(await createInsightsService(db).posts(actorId, query.cursor));
export const getPostInsights = async ({ db, actorId, params }) =>
  ok(await createInsightsService(db).post(actorId, params.id));

export const viewProfile = async ({ db, actorId, params }) =>
  ok(await countProfileView(db, params.id, actorId), 201);
export const viewPost = async ({ db, actorId, params }) =>
  ok(await createViewService(db).start(actorId, params.id), 201);
