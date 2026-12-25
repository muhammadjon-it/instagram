import type { Size } from "./crop";

export const MAX_FILES = 20;
const IMAGES = ["image/jpeg", "image/png", "image/webp"];
const VIDEOS = ["video/mp4", "video/quicktime", "video/webm"];
export const ACCEPT = [...IMAGES, ...VIDEOS, ".mov"].join(",");
const MB = 1_000_000;
const POST_LIMITS = { image: 20, video: 500, seconds: 600 }; // МБ ва сония

export type FileInfo = {
  file: File;
  mimeType: string;
  isVideo: boolean;
  url: string;
  size: Size | null;
  durationMs?: number;
};
export type FileProblem = {
  name: string;
  code: "type" | "size" | "duration" | "broken";
  limit: number;
};

// На ҳар система навъи MOV-ро медонад.
const typeOf = (file: File) =>
  file.type || (/\.mov$/i.test(file.name) ? "video/quicktime" : "");

const imageSize = (url: string) =>
  new Promise<Size | null>((resolve) => {
    const image = new Image();
    image.onload = () =>
      resolve({ width: image.naturalWidth, height: image.naturalHeight });
    image.onerror = () => resolve(null);
    image.src = url;
  });

const videoInfo = (url: string) =>
  new Promise<{ size: Size; seconds: number } | null>((resolve) => {
    const video = document.createElement("video");
    const timer = setTimeout(() => resolve(null), 5000);
    const done = (value: { size: Size; seconds: number } | null) => {
      clearTimeout(timer);
      resolve(value);
    };
    video.preload = "metadata";
    video.onloadedmetadata = () =>
      done(
        video.videoWidth
          ? {
              size: { width: video.videoWidth, height: video.videoHeight },
              seconds: video.duration,
            }
          : null,
      );
    video.onerror = () => done(null);
    video.src = url;
  });

// Ҳадҳои R-017, барои Story дигаранд. Сервер ҳамаи инро бори дигар месанҷад.
export async function readFile(
  file: File,
  limits = POST_LIMITS,
): Promise<FileInfo | FileProblem> {
  const mimeType = typeOf(file);
  const isVideo = VIDEOS.includes(mimeType);
  const limit = isVideo ? limits.video : limits.image;
  const problem = (code: FileProblem["code"]) => ({
    name: file.name,
    code,
    limit,
  });
  if (!isVideo && !IMAGES.includes(mimeType)) return problem("type");
  if (file.size > limit * MB) return problem("size");
  if (!file.size) return problem("broken");
  const url = URL.createObjectURL(file);
  const base = { file, mimeType, isVideo, url };
  if (!isVideo) {
    const size = await imageSize(url);
    if (size) return { ...base, size };
    URL.revokeObjectURL(url);
    return problem("broken");
  }
  // Баъзе MOV дар браузер кушода намешаванд: онҳо бе пешнамоиш қабул мешаванд.
  const info = await videoInfo(url);
  if (info && Number.isFinite(info.seconds)) {
    if (info.seconds > limits.seconds) {
      URL.revokeObjectURL(url);
      return problem("duration");
    }
    return {
      ...base,
      size: info.size,
      durationMs: Math.max(1, Math.round(info.seconds * 1000)),
    };
  }
  return { ...base, size: info?.size ?? null };
}
