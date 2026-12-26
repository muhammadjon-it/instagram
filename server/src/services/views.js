import { forbidden, invalid } from "../utils/errors.js";
import { canViewAccount } from "./access.js";

const MODELS = { posts: "post", reels: "reel" };

// Як кушодан ё пайдо шудан дар экран як тамошо аст. Тамошои худи соҳиб ҳисоб намешавад.
export async function addView(db, viewerId, { kind, id }) {
  if (typeof kind !== "string" || !Object.hasOwn(MODELS, kind))
    throw invalid("kind");
  if (typeof id !== "string") throw invalid("id");
  const model = db[MODELS[kind]];
  const row = await model.findUnique({
    where: { id },
    select: { authorId: true, state: true },
  });
  if (
    row?.state !== "PUBLISHED" ||
    !(await canViewAccount(db, row.authorId, viewerId))
  )
    throw forbidden();
  if (row.authorId !== viewerId)
    await model.update({
      where: { id },
      data: { viewCount: { increment: 1 } },
      select: { id: true },
    });
  return { id, kind };
}
