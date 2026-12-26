import { appError, invalid } from "../utils/errors.js";

const MAX_BYTES = 200_000;
const MAX_CUES = 500;
const MAX_TEXT = 200;
const MAX_MS = 180_000;
const TIME = /^(?:(\d{1,2}):)?([0-5]?\d):([0-5]\d)[.,](\d{3})$/;

const toMs = (text) => {
  const [, hours = 0, minutes, seconds, ms] = TIME.exec(text) ?? [];
  return minutes === undefined
    ? null
    : ((Number(hours) * 60 + Number(minutes)) * 60 + Number(seconds)) * 1000 +
        Number(ms);
};
const clean = (text) => text.replace(/<[^>]*>/g, "").trim();
const wrong = (line) =>
  appError(400, "SUBTITLE_LINE", { subtitles: { code: "LINE", line } });

// SRT ё VTT → [{ startMs, endMs, text }]. Хато рақами сатрро мегӯяд (022-AC6).
export function parseSubtitles(input) {
  if (typeof input !== "string" || !input.trim())
    throw invalid("subtitles", "REQUIRED");
  if (Buffer.byteLength(input) > MAX_BYTES) throw invalid("subtitles", "MAX");
  const lines = input.replace(/^\uFEFF/, "").split(/\r\n|\r|\n/);
  const cues = [];
  let at = 0;
  if (/^WEBVTT(\s|$)/.test(lines[0]))
    // Сарлавҳа то сатри холии аввал.
    while (at < lines.length && lines[at].trim()) at += 1;
  while (at < lines.length) {
    if (!lines[at].trim()) {
      at += 1;
      continue;
    }
    // Эзоҳ ва намуди VTT субтитр нестанд.
    if (/^(NOTE|STYLE|REGION)(\s|$)/.test(lines[at])) {
      while (at < lines.length && lines[at].trim()) at += 1;
      continue;
    }
    // Пеш аз вақт рақам ё номи субтитр меистад.
    if (!lines[at].includes("-->")) at += 1;
    const [from, rest] = (lines[at] ?? "").split("-->");
    const startMs = toMs(from.trim());
    const endMs = rest === undefined ? null : toMs(rest.trim().split(/\s/)[0]);
    if (
      startMs === null ||
      endMs === null ||
      endMs <= startMs ||
      startMs < (cues.at(-1)?.startMs ?? 0)
    )
      throw wrong(Math.min(at + 1, lines.length));
    const line = at + 1;
    at += 1;
    const text = [];
    while (at < lines.length && lines[at].trim()) text.push(lines[at++]);
    const words = clean(text.join("\n"));
    if (!words || words.length > MAX_TEXT) throw wrong(line);
    cues.push({ startMs, endMs, text: words });
    if (cues.length > MAX_CUES) throw invalid("subtitles", "MAX");
  }
  if (!cues.length) throw wrong(1);
  return { subtitles: cues };
}

// Он чи форма мефиристад. Рӯйхати холӣ субтитрро мебардорад.
export function readSubtitles(input) {
  if (!Array.isArray(input)) throw invalid("subtitles");
  if (input.length > MAX_CUES) throw invalid("subtitles", "MAX");
  return input
    .map((cue) => {
      const { startMs, endMs } = cue ?? {};
      const text = typeof cue?.text === "string" ? clean(cue.text) : "";
      if (
        ![startMs, endMs].every(Number.isInteger) ||
        startMs < 0 ||
        endMs <= startMs ||
        endMs > MAX_MS ||
        !text ||
        text.length > MAX_TEXT
      )
        throw invalid("subtitles");
      return { startMs, endMs, text };
    })
    .toSorted((a, b) => a.startMs - b.startMs);
}
