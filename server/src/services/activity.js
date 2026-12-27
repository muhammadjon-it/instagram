import { notFound } from "../utils/errors.js";
import { viewablePosts } from "./access.js";
import { afterCursor, toCursor } from "./cursor.js";
import { postInclude, toMedia } from "./publication.js";

const PAGE = 20;
const KINDS = {
  likes: { model: "like", owner: "accountId" },
  comments: { model: "comment", owner: "authorId" },
};

// Your Activity: лайк ва шарҳҳои худи корбар, аз нав ба кӯҳна (005-AC34).
export function createActivityService(db) {
  return {
    async list(accountId, kind, cursor) {
      if (!Object.hasOwn(KINDS, kind)) throw notFound();
      const { model, owner } = KINDS[kind];
      const rows = await db[model].findMany({
        where: {
          [owner]: accountId,
          ...(kind === "comments" && { state: { not: "HIDDEN" } }),
          ...afterCursor(cursor),
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: PAGE + 1,
      });
      const page = rows.slice(0, PAGE);
      const posts = await db.post.findMany({
        where: {
          AND: [
            { id: { in: page.map((row) => row.postId) } },
            viewablePosts(accountId),
          ],
        },
        include: postInclude,
      });
      const byId = new Map(posts.map((post) => [post.id, post]));
      return {
        items: page.map((row) => {
          const post = byId.get(row.postId);
          // Маводи дастнорас: на акс, на матн, на ном.
          return {
            id: row.id,
            createdAt: row.createdAt,
            text: post ? (row.body ?? post.caption) : null,
            post: post
              ? {
                  id: post.id,
                  kind: post.kind,
                  username: post.author.username,
                  media: post.media[0] ? toMedia(post.media[0]) : null,
                }
              : null,
          };
        }),
        nextCursor:
          rows.length > PAGE ? toCursor(page.at(-1), page.at(-1).id) : null,
      };
    },
  };
}
