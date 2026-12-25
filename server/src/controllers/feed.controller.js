import { hasNewPosts, readFeed } from "../services/feed.js";
import { ok } from "../utils/respond.js";

export const getFeed = async ({ db, actorId, query }) =>
  ok(await readFeed(db, actorId, query.cursor));
export const getFeedNews = async ({ db, actorId, query }) =>
  ok(await hasNewPosts(db, actorId, query.after));
