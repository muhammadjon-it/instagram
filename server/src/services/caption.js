import { invalid } from "../utils/errors.js";

export const MAX_CAPTION = 2200;
// Муҳофизат аз матни бузург пеш аз шумурдан. Як emoji-и мураккаб то 20 воҳид мегирад.
const MAX_UNITS = 100_000;
const segmenter = new Intl.Segmenter();

// Як emoji ё ҳарф бо аломатҳои иловагӣ як аломат ҳисоб мешавад; client ҳамин тавр мешуморад.
export function countCharacters(text) {
  let count = 0;
  for (const _ of segmenter.segment(text)) count += 1;
  return count;
}

// Матни корбар бо сатрҳои нав. Матни холӣ: null.
export function readText(value, field, max) {
  // Аломати NUL-ро PostgreSQL нигоҳ дошта наметавонад.
  if (
    typeof value !== "string" ||
    !value.isWellFormed() ||
    value.includes("\0")
  )
    throw invalid(field);
  if (value.length > MAX_UNITS) throw invalid(field, "TOO_LONG");
  const text = value.replace(/\r\n?/g, "\n");
  if (countCharacters(text) > max) throw invalid(field, "TOO_LONG");
  return text.trim() ? text : null;
}

// Фосила ва аломатҳои нонамоён, ки экран чизе нишон намедиҳад.
const BLANK = /^[\s\p{Cf}\p{Default_Ignorable_Code_Point}]*$/u;

// Матни ҳатмӣ: шарҳ, номи маҷмуа.
export function readRequired(value, field, max) {
  const text = readText(value ?? "", field, max);
  if (!text || BLANK.test(text)) throw invalid(field, "REQUIRED");
  return text.trim();
}

export const readCaption = (value) =>
  value === undefined || value === null
    ? null
    : readText(value, "caption", MAX_CAPTION);
