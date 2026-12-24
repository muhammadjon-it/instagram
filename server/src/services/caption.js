import { invalid } from "../utils/errors.js";

export const MAX_CAPTION = 2200;
// Муҳофизат аз матни бузург пеш аз шумурдан.
const MAX_UNITS = 20_000;
const segmenter = new Intl.Segmenter();

// Як emoji ё ҳарф бо аломатҳои иловагӣ як аломат ҳисоб мешавад; client ҳамин тавр мешуморад.
export function countCharacters(text) {
  let count = 0;
  for (const _ of segmenter.segment(text)) count += 1;
  return count;
}

export function readCaption(value) {
  if (value === undefined || value === null) return null;
  // Аломати NUL-ро PostgreSQL нигоҳ дошта наметавонад.
  if (
    typeof value !== "string" ||
    !value.isWellFormed() ||
    value.includes("\0")
  )
    throw invalid("caption");
  if (value.length > MAX_UNITS) throw invalid("caption", "TOO_LONG");
  const text = value.replace(/\r\n?/g, "\n");
  if (countCharacters(text) > MAX_CAPTION) throw invalid("caption", "TOO_LONG");
  return text.trim() ? text : null;
}
