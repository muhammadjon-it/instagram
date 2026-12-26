import { writeFile } from "node:fs/promises";
import { basename } from "node:path";
import { encode, seconds } from "./encode.js";
import { optimizeImage } from "./optimize.js";
import { imageInput, probeMedia, SAFE_INPUT } from "./probe.js";

const TALL = { width: 720, height: 1280 };
const FADE = 0.3;
const COLORS = { BLACK: "black", WHITE: "white" };
const even = (value) => Math.max(2, Math.round(value / 2) * 2);

// Агар ҳамаи клипҳо як андоза дошта бошанд, он мемонад. Вагарна экрани 9:16 бо канораи сиёҳ.
function canvasOf(sizes) {
  const [first] = sizes;
  if (sizes.some((s) => s.width !== first.width || s.height !== first.height))
    return TALL;
  const scale = Math.min(1, 1280 / Math.max(first.width, first.height));
  return {
    width: even(first.width * scale),
    height: even(first.height * scale),
  };
}

// atempo танҳо 0.5–2-ро мегирад, 3x аз ду қадам иборат аст. Баландии овоз дигар намешавад (R-166).
const tempo = (speed) =>
  speed > 2 ? `atempo=2,atempo=${speed / 2}` : `atempo=${speed}`;

// Гузариш дар дохили худи клип аст, пас дарозии умумӣ дигар намешавад.
function fades(clip, next, length) {
  const size = Math.min(FADE, length / 2);
  return [
    COLORS[clip.transition] &&
      `fade=t=in:st=0:d=${size}:color=${COLORS[clip.transition]}`,
    COLORS[next?.transition] &&
      `fade=t=out:st=${(length - size).toFixed(3)}:d=${size}:color=${COLORS[next.transition]}`,
  ].filter(Boolean);
}

// Аз клипҳо як видеои асосӣ (R-165). clips: { file, isImage, startMs, endMs, speed, transition }.
export async function joinClips({ clips, temp, output }) {
  const parts = [];
  for (const clip of clips) {
    if (!clip.isImage) {
      const info = await probeMedia(clip.file);
      if (!info?.width) throw new Error("OPTIMIZED_MEDIA_MISMATCH");
      parts.push({ clip, file: clip.file, info });
      continue;
    }
    // Акс аввал рост мешавад (EXIF).
    const file = await temp();
    parts.push({ clip, file, info: await optimizeImage(clip.file, file) });
  }
  const { width, height } = canvasOf(parts.map((part) => part.info));
  const made = [];
  for (const [index, { clip, file, info }] of parts.entries()) {
    const length = (clip.endMs - clip.startMs) / clip.speed / 1000;
    const next = await temp();
    const fit = [
      `scale=${width}:${height}:force_original_aspect_ratio=decrease`,
      `pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2`,
      "setsar=1",
    ];
    const picture = clip.isImage
      ? ["loop=-1:1:0", "setpts=N/30/TB"]
      : [`setpts=(PTS-STARTPTS)/${clip.speed}`];
    const video = [
      ...picture,
      "fps=30",
      ...fit,
      ...fades(clip, clips[index + 1], length),
      "format=yuv420p",
    ].join(",");
    const sound = info.hasAudio
      ? `[0:a:0]aformat=sample_rates=48000:channel_layouts=stereo,${tempo(clip.speed)},apad[a]`
      : "anullsrc=r=48000:cl=stereo[a]";
    await encode(
      [
        ...(clip.isImage
          ? imageInput("webp")
          : [...SAFE_INPUT, "-ss", seconds(clip.startMs)]),
        "-i",
        file,
        "-filter_complex",
        `[0:v:0]${video}[v];${sound}`,
        "-map",
        "[v]",
        "-map",
        "[a]",
        "-t",
        length.toFixed(3),
        "-c:v",
        "libx264",
        "-preset",
        "ultrafast",
        "-crf",
        "18",
        "-c:a",
        "pcm_s16le",
        "-f",
        "matroska",
      ],
      next,
      10 * 60_000,
    );
    made.push(next);
  }
  // Файлҳои муваққатӣ дар як папкаанд: concat номи нисбиро аз папкаи рӯйхат мехонад.
  const list = await temp();
  await writeFile(
    list,
    made
      .map((file) => `file '${basename(file).replaceAll("'", "'\\''")}'`)
      .join("\n"),
  );
  await encode(
    [
      "-protocol_whitelist",
      "file,pipe",
      "-format_whitelist",
      "concat,matroska,webm",
      "-f",
      "concat",
      "-safe",
      "0",
      "-i",
      list,
      "-c:v",
      "copy",
      "-c:a",
      "aac",
      "-b:a",
      "192k",
      "-movflags",
      "+faststart",
      "-f",
      "mp4",
    ],
    output,
    10 * 60_000,
  );
  const result = await probeMedia(output);
  const wanted = clips.reduce(
    (sum, clip) => sum + (clip.endMs - clip.startMs) / clip.speed,
    0,
  );
  if (!result?.width || Math.abs(result.durationMs - wanted) > 1500)
    throw new Error("OPTIMIZED_MEDIA_MISMATCH");
  return result;
}
