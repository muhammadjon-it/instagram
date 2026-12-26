import { execFile } from "node:child_process";
import { stat } from "node:fs/promises";
import { promisify } from "node:util";
import ffmpeg from "@ffmpeg-installer/ffmpeg";
import { cropFilter } from "./crop.js";
import {
  imageFormat,
  imageInput,
  probeImage,
  probeMedia,
  SAFE_ENV,
  SAFE_INPUT,
} from "./probe.js";

const run = promisify(execFile);
export const SCALE =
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

export async function optimizeImage(input, output, crop) {
  const format = await imageFormat(input);
  const source = format && (await probeImage(input, format));
  if (!source) throw new Error("OPTIMIZED_MEDIA_MISMATCH");
  const turned = source.orientation >= 5;
  const cut = cropFilter(
    turned ? { width: source.height, height: source.width } : source,
    crop,
  );
  const filters = [
    TURN[source.orientation],
    cut,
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
    cropped: Boolean(cut),
    mimeType: "image/webp",
    byteSize: (await stat(output)).size,
    width: copy.width,
    height: copy.height,
  };
}

// Нусхаи хурдтарро дар output месозад ва маълумоти онро бармегардонад.
// crop: { aspect, x, y, zoom } барои файли пост. cropped мегӯяд, ки чизе бурида шуд.
export async function optimizeMedia({ input, output, mimeType, crop }) {
  if (mimeType.startsWith("image/")) return optimizeImage(input, output, crop);
  const isVideo = mimeType.startsWith("video/");
  const before = await probeMedia(input);
  if (!before) throw new Error("OPTIMIZED_MEDIA_MISMATCH");
  const cut = isVideo ? cropFilter(before, crop) : null;
  const codec = isVideo
    ? [
        "-map",
        "0:v:0",
        "-map",
        "0:a:0?",
        "-vf",
        [cut, SCALE].filter(Boolean).join(","),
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
  const after = await probeMedia(output);
  if (
    !after ||
    Math.abs(after.durationMs - before.durationMs) > 1000 ||
    before.hasAudio !== after.hasAudio
  )
    throw new Error("OPTIMIZED_MEDIA_MISMATCH");
  return {
    cropped: Boolean(cut),
    // Safari овози WebM ва OGG-ро намехонад, пас нусхаи M4A ҳамеша лозим аст.
    required: ["audio/webm", "audio/ogg"].includes(mimeType),
    mimeType: isVideo ? "video/mp4" : "audio/mp4",
    byteSize: (await stat(output)).size,
    durationMs: after.durationMs,
    width: after.width,
    height: after.height,
  };
}
