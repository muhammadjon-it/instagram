import { appError, forbidden, invalid } from "../utils/errors.js";
import { viewablePosts } from "./access.js";
import { readChat } from "./chatRows.js";
import { canSee } from "./message.js";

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

// Ба хизмати беруна танҳо худи матн меравад: на ном, на ID.
async function translateText(text, from, to) {
  const lines = [];
  for (const line of text.split("\n")) {
    const parts = [];
    for (const piece of pieces(line))
      parts.push(await ask(piece.trim(), from, to));
    lines.push(parts.join(" "));
  }
  return lines.join("\n");
}

// Паёми Direct (R-106). Матни чат дар хотираи сервер намемонад.
export async function translateMessage(db, viewerId, id, language) {
  if (!LANGUAGES.includes(language)) throw invalid("language");
  const message = await db.message.findUnique({
    where: { id },
    select: { conversationId: true, seq: true, body: true },
  });
  const chat =
    message && (await readChat(db, viewerId, message.conversationId));
  if (!chat || !canSee(chat, message.seq) || !message.body) throw forbidden();
  const from = languageOf(message.body);
  if (!from || from === language) throw unavailable();
  return { text: await translateText(message.body, from, language) };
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
  const text = await translateText(post.caption, from, language);
  cache.set(key, text);
  if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value);
  return { text };
}
