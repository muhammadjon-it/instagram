import { invalid } from "../utils/errors.js";
import { readText } from "./caption.js";

// Ин файл аз post.js вобаста нест, то publication.js онро бе давраи import истифода барад.

// { mediaId: матн }: матни холӣ онро мегирад (R-192).
export async function saveSlideTexts(tx, postId, input) {
  if (input === null || typeof input !== "object" || Array.isArray(input))
    throw invalid("slideTexts");
  for (const [id, text] of Object.entries(input)) {
    const { count } = await tx.media.updateMany({
      where: { id, postId },
      data: { slideText: readText(text, "slideTexts", 500)?.trim() ?? null },
    });
    if (!count) throw invalid("slideTexts");
  }
}

// Қисми намоён дар тӯри профил, бо фоиз (R-194). null: миёна.
export function readGrid(input) {
  if (input === null) return { gridX: null, gridY: null };
  const { x, y } = input ?? {};
  if (![x, y].every((one) => Number.isInteger(one) && one >= 0 && one <= 100))
    throw invalid("grid");
  return { gridX: x, gridY: y };
}
export const toGrid = ({ gridX: x, gridY: y }) =>
  x === null || x === undefined ? null : { x, y };
