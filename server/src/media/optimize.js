import { execFile } from "node:child_process";
import { stat } from "node:fs/promises";
import { promisify } from "node:util";
import ffmpeg from "@ffmpeg-installer/ffmpeg";
import {
  imageFormat,
  imageInput,
  probeImage,
  probeMedia,
  SAFE_ENV,
  SAFE_INPUT,
} from "./probe.js";

const run = promisify(execFile);
const SCALE =
  "scale=w='if(gt(iw,ih),trunc(min(1280,iw)/2)*2,-2)':h='if(gt(iw,ih),-2,trunc(min(1280,ih)/2)*2)'";

// Самти EXIF → филтрҳои FFmpeg, то акс рост истад.
const TURN = {
  2: "hflip",
  3: "hflip,vflip",
  4: "vflip",
  5: "transpose=0",
  6: "transpose=1",
  7: "transpose=3",
  8: "transpose=2",
};

async function optimizeImage(input, output) {
  const format = await imageFormat(input);
  const source = format && (await probeImage(input, format));
  if (!source) throw new Error("OPTIMIZED_MEDIA_MISMATCH");
  const filters = [
    TURN[source.orientation],
    "scale=w='min(2160,iw)':h='min(2160,ih)':force_original_aspect_ratio=decrease:flags=lanczos",
  ]
    .filter(Boolean)
    .join(",");
  await run(
    ffmpeg.path,
    [
      "-y",
      "-nostdin",
      "-v",
      "error",
      ...imageInput(format),
      "-i",
      input,
      "-vf",
      filters,
      "-frames:v",
      "1",
      "-c:v",
      "libwebp",
      "-quality",
      "80",
      "-map_metadata",
      "-1",
      "-f",
      "webp",
      output,
    ],
    {
      env: SAFE_ENV,
      timeout: 60_000,
      maxBuffer: 16_000_000,
      windowsHide: true,
    },
  );
  const copy = await probeImage(output, "webp");
  if (!copy) throw new Error("OPTIMIZED_MEDIA_MISMATCH");
  return {
    mimeType: "image/webp",
    byteSize: (await stat(output)).size,
    width: copy.width,
    height: copy.height,
  };
}

// Нусхаи хурдтарро дар output месозад ва маълумоти онро бармегардонад.
export async function optimizeMedia({ input, output, mimeType }) {
  if (mimeType.startsWith("image/")) return optimizeImage(input, output);
  const isVideo = mimeType.startsWith("video/");
  const codec = isVideo
    ? [
        "-map",
        "0:v:0",
        "-map",
        "0:a:0?",
        "-vf",
        SCALE,
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "26",
        "-pix_fmt",
        "yuv420p",
      ]
    : ["-map", "0:a:0", "-vn"];
  await run(
    ffmpeg.path,
    [
      "-y",
      "-nostdin",
      "-v",
      "error",
      ...SAFE_INPUT,
      "-i",
      input,
      ...codec,
      "-c:a",
      "aac",
      "-b:a",
      "128k",
      "-map_metadata",
      "-1",
      "-movflags",
      "+faststart",
      "-threads",
      "2",
      "-f",
      "mp4",
      output,
    ],
    {
      env: SAFE_ENV,
      timeout: 30 * 60_000,
      maxBuffer: 16_000_000,
      windowsHide: true,
    },
  );
  const [before, after] = [await probeMedia(input), await probeMedia(output)];
  if (
    !before ||
    !after ||
    Math.abs(after.durationMs - before.durationMs) > 1000 ||
    before.hasAudio !== after.hasAudio
  )
    throw new Error("OPTIMIZED_MEDIA_MISMATCH");
  return {
    mimeType: isVideo ? "video/mp4" : "audio/mp4",
    byteSize: (await stat(output)).size,
    durationMs: after.durationMs,
    width: after.width,
    height: after.height,
  };
}
