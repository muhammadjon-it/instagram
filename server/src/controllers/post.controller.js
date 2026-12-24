import { createPost } from "../services/post.js";
import { ok } from "../utils/respond.js";

export const createPostHandler = async ({
  db,
  actorId,
  body,
  pipeline,
  afterCommit,
}) => {
  const post = await createPost(db, actorId, body);
  afterCommit(() => post.media.forEach((file) => pipeline.enqueue(file.id)));
  return ok(post, 201);
};
