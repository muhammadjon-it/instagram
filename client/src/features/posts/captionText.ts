export const MAX_CAPTION = 2200;
const segmenter = new Intl.Segmenter();

// Як emoji як аломат аст. Сервер дар services/caption.js ҳамин тавр мешуморад.
export function countCharacters(text: string) {
  let count = 0;
  for (const _ of segmenter.segment(text)) count += 1;
  return count;
}

export type CaptionPart = { text: string; href?: string };
const LINK =
  /(?<![\p{L}\p{N}_&/.])(?:@([a-z0-9._]*[a-z0-9_])|#([\p{L}\p{N}\p{M}_]+))/giu;

// Матнро ба қисмҳо ҷудо мекунад: @ном ва #ҳештег пайванд мешаванд, боқимонда матни оддӣ мемонад.
export function splitCaption(text: string): CaptionPart[] {
  const parts: CaptionPart[] = [];
  let end = 0;
  for (const match of text.matchAll(LINK)) {
    if (match.index > end) parts.push({ text: text.slice(end, match.index) });
    const [whole, name, tag] = match;
    parts.push({
      text: whole,
      href: name
        ? `/${name.toLowerCase()}`
        : `/tags/${encodeURIComponent(tag.toLowerCase())}`,
    });
    end = match.index + whole.length;
  }
  if (end < text.length) parts.push({ text: text.slice(end) });
  return parts;
}
