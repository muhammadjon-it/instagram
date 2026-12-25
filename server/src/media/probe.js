import { execFile } from "node:child_process";
import { open } from "node:fs/promises";
import { promisify } from "node:util";
import ffprobe from "@ffprobe-installer/ffprobe";

const run = promisify(execFile);

// Файли бегона набояд ffmpeg-ро ба шабака ё файли дигар (масалан тавассути плейлист) барад.
export const SAFE_INPUT = [
  "-protocol_whitelist",
  "file,pipe",
  "-format_whitelist",
  "mov,mp4,m4a,3gp,3g2,mj2,matroska,webm,ogg,mp3,wav",
];

// ffmpeg файли бегонаро мехонад, пас ба он пароли база ва дигар танзимот дода намешавад.
export const SAFE_ENV = Object.fromEntries(
  ["PATH", "Path", "SystemRoot", "TEMP", "TMP", "HOME"]
    .filter((k) => process.env[k])
    .map((k) => [k, process.env[k]]),
);

// Навъи воқеии файлро аз мундариҷааш муайян мекунад. Агар шинохта нашавад, null.
export async function probeMedia(file) {
  const format = await imageFormat(file);
  if (format) {
    const image = await probeImage(file, format);
    if (!image) return null;
    const turned = image.orientation >= 5;
    return {
      mimeType: `image/${format}`,
      width: turned ? image.height : image.width,
      height: turned ? image.width : image.height,
    };
  }
  let data;
  try {
    data = JSON.parse(
      await ffprobeRun([
        "-show_format",
        "-show_streams",
        "-print_format",
        "json",
        file,
      ]),
    );
  } catch {
    return null;
  }
  const container = data.format ?? {};
  const names = (container.format_name ?? "").split(",");
  const streams = data.streams ?? [];
  const video = streams.find(
    (s) => s.codec_type === "video" && !s.disposition?.attached_pic,
  );
  const audio = streams.find((s) => s.codec_type === "audio");
  let mimeType = null;
  if (names.includes("mov"))
    mimeType = !video
      ? "audio/mp4"
      : container.tags?.major_brand?.trim() === "qt"
        ? "video/quicktime"
        : "video/mp4";
  else if (
    names.includes("webm") &&
    ["vp8", "vp9", "av1"].includes(video?.codec_name)
  )
    mimeType = "video/webm";
  else if (names.includes("webm") && !video) mimeType = "audio/webm";
  else if (names.includes("ogg") && !video) mimeType = "audio/ogg";
  else if (names.includes("mp3")) mimeType = "audio/mpeg";
  else if (names.includes("wav")) mimeType = "audio/wav";
  if (!mimeType || (!video && !audio)) return null;
  const seconds = Number(container.duration) || (await lastPacket(file));
  if (!(seconds > 0)) return null;
  const rotation =
    Math.abs(
      Number(
        video?.side_data_list?.find((d) => d.rotation !== undefined)
          ?.rotation ??
          video?.tags?.rotate ??
          0,
      ),
    ) % 180;
  return {
    mimeType,
    durationMs: Math.round(seconds * 1000),
    hasAudio: Boolean(audio),
    ...(video
      ? rotation === 90
        ? { width: video.height, height: video.width }
        : { width: video.width, height: video.height }
      : {}),
  };
}

// Аксро аз байтҳои аввалаш мешиносад: jpeg, png, webp ё null.
export async function imageFormat(file) {
  const handle = await open(file);
  try {
    const head = (
      await handle.read(Buffer.alloc(12), 0, 12, 0)
    ).buffer.toString("latin1");
    if (head.startsWith("\xff\xd8\xff")) return "jpeg";
    if (head.startsWith("\x89PNG\r\n\x1a\n")) return "png";
    return head.startsWith("RIFF") && head.endsWith("WEBP") ? "webp" : null;
  } finally {
    await handle.close();
  }
}

// Формат маҷбуран дода мешавад, то файл худро чизи дигар нишон надиҳад. max_pixels акси аз ҳад калонро манъ мекунад.
export const imageInput = (format) => [
  "-protocol_whitelist",
  "file,pipe",
  "-max_pixels",
  "268000000",
  "-f",
  `${format}_pipe`,
];

// Андозаи аслӣ ва самти EXIF (1–8), ки телефон ба акс менависад.
export async function probeImage(file, format) {
  try {
    const { stdout } = await run(
      ffprobe.path,
      [
        "-v",
        "error",
        ...imageInput(format),
        "-show_frames",
        "-print_format",
        "json",
        file,
      ],
      {
        env: SAFE_ENV,
        timeout: 60_000,
        maxBuffer: 16_000_000,
        windowsHide: true,
      },
    );
    const frame = JSON.parse(stdout).frames?.[0];
    return frame?.width && frame.height
      ? {
          width: frame.width,
          height: frame.height,
          orientation: Number(frame.tags?.Orientation) || 1,
        }
      : null;
  } catch {
    return null;
  }
}

// WebM-и дар браузер сабтшуда давомнокиро дар сарлавҳа надорад.
async function lastPacket(file) {
  try {
    const times = (
      await ffprobeRun([
        "-show_entries",
        "packet=pts_time",
        "-of",
        "csv=p=0",
        file,
      ])
    )
      .split(/\r?\n/)
      .map(parseFloat)
      .filter(Number.isFinite);
    return times.reduce((max, t) => Math.max(max, t), 0);
  } catch {
    return 0;
  }
}

async function ffprobeRun(args) {
  const { stdout } = await run(
    ffprobe.path,
    ["-v", "error", ...SAFE_INPUT, ...args],
    {
      env: SAFE_ENV,
      timeout: 60_000,
      maxBuffer: 64_000_000,
      windowsHide: true,
    },
  );
  return stdout;
}
