import { forbidden, invalid } from "../utils/errors.js";
import { readRequired } from "./caption.js";
import { afterCursor, toCursor } from "./cursor.js";
import { storyInclude, toStories } from "./story.js";
import { activeStories } from "./storyAccess.js";

const PAGE = 24;
const MAX_PROMPT = 80;

// «Add Yours» (R-159): танҳо Stories-и фаъол ва барои бинанда дастрас, худи ӯ низ.
const inChain = (chainId, viewerId) => ({
  elements: { some: { chainId } },
  OR: [
    {
      authorId: viewerId,
      state: "PUBLISHED",
      expiresAt: { gt: new Date() },
    },
    activeStories(viewerId),
  ],
});

// Мавзӯи нав ё пайвастан ба мавҷуда. Мавзӯи дастнорас вуҷуд надорад.
export async function readChain(tx, authorId, { prompt, chainId }) {
  if (chainId === undefined)
    return tx.storyChain.create({
      data: { prompt: readRequired(prompt, "elements", MAX_PROMPT) },
    });
  if (typeof chainId !== "string") throw invalid("elements");
  if (!(await tx.story.count({ where: inChain(chainId, authorId) })))
    throw forbidden();
  return tx.storyChain.findUniqueOrThrow({ where: { id: chainId } });
}

export async function readChainStories(db, viewerId, chainId, cursor) {
  const rows = await db.story.findMany({
    where: { AND: [inChain(chainId, viewerId), afterCursor(cursor)] },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: PAGE + 1,
    include: storyInclude,
  });
  if (!rows.length && !cursor) throw forbidden();
  const page = rows.slice(0, PAGE);
  return {
    stories: await toStories(db, viewerId, page),
    nextCursor:
      rows.length > PAGE ? toCursor(page.at(-1), page.at(-1).id) : null,
  };
}
