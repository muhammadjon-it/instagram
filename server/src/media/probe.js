import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import sharp from 'sharp';
import ffprobe from '@ffprobe-installer/ffprobe';

const run = promisify(execFile);
// Кэши sharp файлро кушода нигоҳ медорад, ва Windows онро кӯчондан ё ҳазф кардан намегузорад.
sharp.cache(false);
const IMAGE = { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

// Файли бегона набояд ffmpeg-ро ба шабака ё файли дигар (масалан тавассути плейлист) барад.
export const SAFE_INPUT = ['-protocol_whitelist', 'file,pipe', '-format_whitelist', 'mov,mp4,m4a,3gp,3g2,mj2,matroska,webm,mp3,wav'];

// ffmpeg файли бегонаро мехонад, пас ба он пароли база ва дигар танзимот дода намешавад.
export const SAFE_ENV = Object.fromEntries(['PATH', 'Path', 'SystemRoot', 'TEMP', 'TMP', 'HOME'].filter((k) => process.env[k]).map((k) => [k, process.env[k]]));

// Навъи воқеии файлро аз мундариҷааш муайян мекунад. Агар шинохта нашавад, null.
export async function probeMedia(file) {
  try {
    const meta = await sharp(file).metadata();
    const turned = meta.orientation >= 5;
    return IMAGE[meta.format] ? { mimeType: IMAGE[meta.format], width: turned ? meta.height : meta.width, height: turned ? meta.width : meta.height } : null;
  } catch (error) {
    if (error.code) throw error;
  }
  let data;
  try {
    data = JSON.parse(await ffprobeRun(['-show_format', '-show_streams', '-print_format', 'json', file]));
  } catch {
    return null;
  }
  const format = data.format ?? {};
  const names = (format.format_name ?? '').split(',');
  const streams = data.streams ?? [];
  const video = streams.find((s) => s.codec_type === 'video' && !s.disposition?.attached_pic);
  const audio = streams.find((s) => s.codec_type === 'audio');
  let mimeType = null;
  if (names.includes('mov')) mimeType = !video ? 'audio/mp4' : format.tags?.major_brand?.trim() === 'qt' ? 'video/quicktime' : 'video/mp4';
  else if (names.includes('webm') && ['vp8', 'vp9', 'av1'].includes(video?.codec_name)) mimeType = 'video/webm';
  else if (names.includes('mp3')) mimeType = 'audio/mpeg';
  else if (names.includes('wav')) mimeType = 'audio/wav';
  if (!mimeType || (!video && !audio)) return null;
  const seconds = Number(format.duration) || await lastPacket(file);
  if (!(seconds > 0)) return null;
  const rotation = Math.abs(Number(video?.side_data_list?.find((d) => d.rotation !== undefined)?.rotation ?? video?.tags?.rotate ?? 0)) % 180;
  return {
    mimeType, durationMs: Math.round(seconds * 1000), hasAudio: Boolean(audio),
    ...(video ? (rotation === 90 ? { width: video.height, height: video.width } : { width: video.width, height: video.height }) : {}),
  };
}

// WebM-и дар браузер сабтшуда давомнокиро дар сарлавҳа надорад.
async function lastPacket(file) {
  try {
    const times = (await ffprobeRun(['-show_entries', 'packet=pts_time', '-of', 'csv=p=0', file])).split(/\r?\n/).map(parseFloat).filter(Number.isFinite);
    return times.reduce((max, t) => Math.max(max, t), 0);
  } catch {
    return 0;
  }
}

async function ffprobeRun(args) {
  const { stdout } = await run(ffprobe.path, ['-v', 'error', ...SAFE_INPUT, ...args], { env: SAFE_ENV, timeout: 60_000, maxBuffer: 64_000_000, windowsHide: true });
  return stdout;
}
