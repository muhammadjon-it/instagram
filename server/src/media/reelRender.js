import { execFile } from "node:child_process";
import { stat } from "node:fs/promises";
import { promisify } from "node:util";
import ffmpeg from "@ffmpeg-installer/ffmpeg";
import { optimizeImage, SCALE } from "./optimize.js";
import { probeMedia, SAFE_ENV, SAFE_INPUT } from "./probe.js";

const run = promisify(execFile);
// Remix: ду нимаи баробари экрани 9:16, асл дар чап (010-AC29).
const HALF = { width: 360, height: 1280 };
const half = `scale=${HALF.width}:${HALF.height}:force_original_aspect_ratio=increase,crop=${HALF.width}:${HALF.height},setsar=1,fps=30`;
const seconds = (ms) => (ms / 1000).toFixed(3);

const encode = (args, output, timeout) =>
  run(
    ffmpeg.path,
    [
      "-y",
      "-nostdin",
      "-v",
      "error",
      ...args,
      "-map_metadata",
      "-1",
      "-threads",
      "2",
      output,
    ],
    { env: SAFE_ENV, timeout, maxBuffer: 16_000_000, windowsHide: true },
  );

// Як гузариши FFmpeg аз рӯйи дастури ReelEdit: буридан, Remix ва омехтани садо.
// remix: файли асл ё null. audio: { file, startMs } ё null. Баландии садо 0–100.
export async function renderReel({
  input,
  output,
  startMs = 0,
  endMs,
  remix = null,
  audio = null,
  videoVolume = 100,
  audioVolume = 100,
}) {
  const source = await probeMedia(input);
  if (!source?.width) throw new Error("OPTIMIZED_MEDIA_MISMATCH");
  const length =
    Math.min(endMs ?? source.durationMs, source.durationMs) - startMs;
  if (!(length > 0)) throw new Error("OPTIMIZED_MEDIA_MISMATCH");

  const inputs = [...SAFE_INPUT, "-ss", seconds(startMs), "-i", input];
  // Садоҳое, ки омехта мешаванд: [рақами input, баландӣ].
  const sounds = source.hasAudio ? [[0, videoVolume]] : [];
  let video = `[0:v:0]${SCALE}[v]`;
  let next = 1;
  if (remix) {
    const original = await probeMedia(remix);
    if (!original?.width) throw new Error("OPTIMIZED_MEDIA_MISMATCH");
    // Асли кӯтоҳтар то охири видеои нав такрор мешавад.
    inputs.push("-stream_loop", "-1", ...SAFE_INPUT, "-i", remix);
    video = `[1:v:0]${half}[left];[0:v:0]${half}[right];[left][right]hstack=inputs=2[v]`;
    if (original.hasAudio && !audio) sounds.push([1, audioVolume]);
    next = 2;
  }
  if (audio) {
    inputs.push(...SAFE_INPUT, "-ss", seconds(audio.startMs), "-i", audio.file);
    sounds.push([next, audioVolume]);
  }
  // amix садоҳоро ба шумораашон тақсим мекунад, volume онро бармегардонад. apad: садои кӯтоҳ видеоро намебурад.
  const parts = sounds.map(
    ([index, volume], i) =>
      `[${index}:a:0]aformat=sample_rates=48000:channel_layouts=stereo,volume=${volume / 100},apad[a${i}]`,
  );
  const mix =
    sounds.length > 1
      ? `${sounds.map((_, i) => `[a${i}]`).join("")}amix=inputs=${sounds.length}:dropout_transition=0,volume=${sounds.length}[a]`
      : null;
  await encode(
    [
      ...inputs,
      "-filter_complex",
      [video, ...parts, mix].filter(Boolean).join(";"),
      "-map",
      "[v]",
      ...(sounds.length ? ["-map", mix ? "[a]" : "[a0]"] : []),
      "-t",
      seconds(length),
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-crf",
      "26",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-b:a",
      "128k",
      "-movflags",
      "+faststart",
      "-f",
      "mp4",
    ],
    output,
    30 * 60_000,
  );
  const made = await probeMedia(output);
  if (
    !made?.width ||
    Math.abs(made.durationMs - length) > 1000 ||
    made.hasAudio !== sounds.length > 0
  )
    throw new Error("OPTIMIZED_MEDIA_MISMATCH");
  return {
    mimeType: "video/mp4",
    byteSize: (await stat(output)).size,
    durationMs: made.durationMs,
    width: made.width,
    height: made.height,
    hasAudio: made.hasAudio,
  };
}

const BOOMERANG_MS = 2000;
const BOOMERANG_LOOPS = 3;
// Boomerang (R-161): то 2 сонияи аввал пешу қафо, бе садо. Такрор бе рамзгузории дуюм мешавад.
export async function renderBoomerang({ input, once, output }) {
  await encode(
    [
      ...SAFE_INPUT,
      "-t",
      seconds(BOOMERANG_MS),
      "-i",
      input,
      "-filter_complex",
      `[0:v:0]${SCALE},fps=30,setsar=1,split[a][b];[b]reverse[r];[a][r]concat=n=2:v=1[v]`,
      "-map",
      "[v]",
      "-an",
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-crf",
      "26",
      "-pix_fmt",
      "yuv420p",
      "-f",
      "mp4",
    ],
    once,
    5 * 60_000,
  );
  await encode(
    [
      "-stream_loop",
      String(BOOMERANG_LOOPS - 1),
      ...SAFE_INPUT,
      "-i",
      once,
      "-c",
      "copy",
      "-movflags",
      "+faststart",
      "-f",
      "mp4",
    ],
    output,
    60_000,
  );
  const made = await probeMedia(output);
  if (!made?.width || made.hasAudio)
    throw new Error("OPTIMIZED_MEDIA_MISMATCH");
  return {
    mimeType: "video/mp4",
    byteSize: (await stat(output)).size,
    durationMs: made.durationMs,
    width: made.width,
    height: made.height,
  };
}

// Cover: акси муаллиф дар таносуби видео ё кадри худи видео.
export async function renderPoster({ video, output, atMs = 0, image = null }) {
  const size = await probeMedia(video);
  if (!size?.width) throw new Error("OPTIMIZED_MEDIA_MISMATCH");
  if (image) {
    const aspect = size.width / size.height;
    await optimizeImage(image, output, { aspect, x: 0.5, y: 0.5, zoom: 1 });
    return;
  }
  // Дар худи лаҳзаи охир кадр нест.
  const at = Math.max(0, Math.min(atMs, size.durationMs - 100));
  await encode(
    [
      ...SAFE_INPUT,
      "-ss",
      seconds(at),
      "-i",
      video,
      "-map",
      "0:v:0",
      "-frames:v",
      "1",
      "-c:v",
      "libwebp",
      "-quality",
      "80",
      "-f",
      "webp",
    ],
    output,
    60_000,
  );
  if (!(await stat(output)).size) throw new Error("OPTIMIZED_MEDIA_MISMATCH");
}

// «Садои аслӣ»: садои худи Reel ҳамчун M4A (010-AC18).
export async function extractSound({ video, output }) {
  await encode(
    [
      ...SAFE_INPUT,
      "-i",
      video,
      "-map",
      "0:a:0",
      "-vn",
      "-c:a",
      "aac",
      "-b:a",
      "128k",
      "-f",
      "mp4",
    ],
    output,
    5 * 60_000,
  );
  const made = await probeMedia(output);
  if (!made) throw new Error("OPTIMIZED_MEDIA_MISMATCH");
  return { byteSize: (await stat(output)).size, durationMs: made.durationMs };
}
