import { appError, forbidden, invalid } from "../utils/errors.js";
import { viewablePosts } from "./access.js";

const URL_DEFAULT = "https://api.mymemory.translated.net/get";
// Ҳадди MyMemory барои як дархост 500 байт аст.
const MAX_BYTES = 450;
const LANGUAGES = ["tg", "ru", "en"];
const CACHE_SIZE = 500;
const cache = new Map();

// Забон дар сервери худамон аз рӯйи ҳарфҳо: пеш аз пахши тугма чизе берун намеравад (D8).
export function languageOf(text) {
  if (/[ӣӯқғҳҷ]/i.test(text)) return "tg";
  if (/[а-яё]/i.test(text)) return "ru";
  return /[a-z]/i.test(text) ? "en" : null;
}

const size = (text) => Buffer.byteLength(text);
// Сатрҳо нигоҳ дошта мешаванд, сатри дароз аз байни калимаҳо бурида мешавад.
export function pieces(line) {
  const out = [""];
  for (const word of line.split(/(?<=\s)/)) {
    if (size(out.at(-1) + word) <= MAX_BYTES) out[out.length - 1] += word;
    else if (size(word) <= MAX_BYTES) out.push(word);
    else
      for (const char of word) {
        if (size(out.at(-1) + char) > MAX_BYTES) out.push("");
        out[out.length - 1] += char;
      }
  }
  return out.filter((piece) => piece.trim());
}

const unavailable = () => appError(503, "TRANSLATION_UNAVAILABLE");

async function ask(text, from, to) {
  const base = process.env.TRANSLATE_URL || URL_DEFAULT;
  if (base === "off") throw unavailable();
  const url = new URL(base);
  url.searchParams.set("q", text);
  url.searchParams.set("langpair", `${from}|${to}`);
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    const body = await res.json();
    const result = body?.responseData?.translatedText;
    if (res.ok && Number(body.responseStatus) === 200 && result) return result;
  } catch {
    // Хатои шабака ё ҷавоби нофаҳмо: матни аслӣ дар ҷояш мемонад (017-AC17).
  }
  throw unavailable();
}

export async function translateCaption(db, viewerId, postId, language) {
  if (!LANGUAGES.includes(language)) throw invalid("language");
  const post = await db.post.findFirst({
    where: { AND: [{ id: postId }, viewablePosts(viewerId)] },
    select: { caption: true, author: { select: { visibility: true } } },
  });
  if (!post) throw forbidden();
  const from = post.caption && languageOf(post.caption);
  // Матни ҳисоби пӯшида ба хизмати беруна намеравад.
  if (post.author.visibility !== "PUBLIC" || !from || from === language)
    throw unavailable();
  const key = `${from}|${language}|${post.caption}`;
  if (cache.has(key)) return { text: cache.get(key) };
  const lines = [];
  for (const line of post.caption.split("\n")) {
    const parts = [];
    for (const piece of pieces(line))
      parts.push(await ask(piece.trim(), from, language));
    lines.push(parts.join(" "));
  }
  const text = lines.join("\n");
  cache.set(key, text);
  if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value);
  return { text };
}
