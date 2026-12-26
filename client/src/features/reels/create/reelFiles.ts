import { readFile, type FileInfo } from "@/features/posts/create/files";

const MB = 1_000_000;
const LIMITS = { image: 20, video: 300, seconds: 180 };
export const VIDEO_ACCEPT = "video/mp4,video/quicktime,video/webm,.mov";
export const COVER_ACCEPT = "image/jpeg,image/png,image/webp";
export const AUDIO_ACCEPT = ".mp3,.m4a,.wav,audio/mpeg,audio/mp4,audio/wav";

export type ReelProblem = {
  name: string;
  code:
    | "type"
    | "size"
    | "duration"
    | "broken"
    | "audioType"
    | "audioDuration"
    | "coverType"
    | "clipType"
    | "tooMany";
  limit: number;
};

// Ҳадҳои R-017 барои Reel: 300 МБ ва 3 дақиқа. Сервер ҳамаро бори дигар месанҷад.
export async function readVideo(file: File): Promise<FileInfo | ReelProblem> {
  if (file.type.startsWith("image/"))
    return { name: file.name, code: "type", limit: 0 };
  return readFile(file, LIMITS);
}
export async function readCover(file: File): Promise<FileInfo | ReelProblem> {
  if (!COVER_ACCEPT.split(",").includes(file.type))
    return { name: file.name, code: "coverType", limit: 0 };
  return readFile(file, LIMITS);
}

// Браузерҳо M4A ва WAV-ро бо номҳои гуногун меноманд.
const audioTypes: Record<string, string> = {
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  wav: "audio/wav",
};
export type AudioFile = { file: File; mimeType: string; durationMs: number };
export async function readAudio(file: File): Promise<AudioFile | ReelProblem> {
  const problem = (code: ReelProblem["code"], limit = 0) => ({
    name: file.name,
    code,
    limit,
  });
  const ending = /\.([a-z0-9]+)$/i.exec(file.name)?.[1].toLowerCase() ?? "";
  const mimeType = audioTypes[ending];
  if (!mimeType) return problem("audioType");
  if (file.size > 20 * MB) return problem("size", 20);
  const url = URL.createObjectURL(file);
  const seconds = await new Promise<number | null>((resolve) => {
    const audio = new Audio();
    const timer = setTimeout(() => resolve(null), 5000);
    const done = (value: number | null) => {
      clearTimeout(timer);
      resolve(value);
    };
    audio.preload = "metadata";
    audio.onloadedmetadata = () => done(audio.duration);
    audio.onerror = () => done(null);
    audio.src = url;
  });
  URL.revokeObjectURL(url);
  if (!seconds || !Number.isFinite(seconds)) return problem("broken");
  if (seconds > LIMITS.seconds) return problem("audioDuration");
  return {
    file,
    mimeType,
    durationMs: Math.max(1, Math.round(seconds * 1000)),
  };
}
