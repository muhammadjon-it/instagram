// Файлҳои санҷишӣ: рӯйхат, скачат ба public/mock/ ва CREDITS.md.
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import ffmpeg from "@ffmpeg-installer/ffmpeg";
import { accounts, owner } from "./accounts.mjs";
import { chats } from "./texts.mjs";

const run = promisify(execFile);
export const FOLDER = path.resolve("public/mock");

// Ҳамаи акс ва видеои як карусел як андоза доранд, шаклҳо аз пост ба пост иваз мешаванд.
const SHAPES = [
  [1080, 1350],
  [1080, 1080],
  [1080, 1350],
  [1080, 720],
];
export const shapeOf = (index) => SHAPES[index % SHAPES.length];
export const parsePost = (text) => {
  const at = text.indexOf(" | ");
  return { refs: text.slice(0, at).split(","), caption: text.slice(at + 3) };
};

// ref → { name, mimeType, width, height }
export function listFiles() {
  const files = new Map();
  const add = (ref, [width, height]) => {
    if (files.has(ref)) throw new Error(`Акс такрор шуд: ${ref}`);
    const video = ref.startsWith("v");
    files.set(ref, {
      ref,
      width,
      height,
      mimeType: video
        ? "video/mp4"
        : ref.startsWith("p")
          ? "image/jpeg"
          : "image/webp",
      name: video
        ? `video-${ref.slice(1)}.mp4`
        : ref.startsWith("p")
          ? `pexels-${ref.slice(1)}.jpg`
          : `photo-${ref}.webp`,
    });
  };
  for (const account of accounts) {
    if (account.avatar) add(account.avatar, [320, 320]);
    account.posts.forEach((text, index) => {
      for (const ref of parsePost(text).refs)
        add(ref, ref.startsWith("v") ? [1280, 720] : shapeOf(index));
    });
    for (const ref of account.reels) add(ref, [720, 1280]);
    for (const ref of account.stories) add(ref, [1080, 1920]);
  }
  for (const ref of [
    ...owner.highlights.flatMap(([, refs]) => refs),
    ...owner.archive,
  ])
    add(ref, [1080, 1920]);
  for (const [, , lines] of chats)
    for (const line of lines)
      if (line.includes("photo:")) add(line.split("photo:")[1], [1080, 720]);
  return [...files.values()];
}

const get = async (url, options) => {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(60_000),
    ...options,
  });
  if (!response.ok && response.status !== 302)
    throw new Error(`${response.status} ${url}`);
  return response;
};

// Аввал нусхаи 720p, агар набошад файли аслӣ. ffmpeg аз шабака суст мехонад, пас файл пурра гирифта мешавад.
async function fetchVideo(id, width, height) {
  const page = await get(`https://www.pexels.com/download/video/${id}/`, {
    redirect: "manual",
  });
  const source = page.headers.get("location");
  if (new URL(source).hostname !== "videos.pexels.com")
    throw new Error(`Суроғаи ношинос барои ${id}`);
  const fps = /\d+fps/.exec(source)?.[0];
  const small = `https://videos.pexels.com/video-files/${id}/${id}-hd_${width}_${height}_${fps}.mp4`;
  const signal = AbortSignal.timeout(9 * 60_000);
  const response = await get(small, { signal }).catch(() =>
    get(source, { signal }),
  );
  return Buffer.from(await response.arrayBuffer());
}

async function download({ ref, name, width, height }) {
  const target = path.join(FOLDER, name);
  const part = `${target}.part`;
  if (ref.startsWith("v")) {
    const raw = `${target}.source`;
    await writeFile(raw, await fetchVideo(ref.slice(1), width, height));
    await run(
      ffmpeg.path,
      [
        ...["-y", "-nostdin", "-v", "error", "-t", "10", "-i", raw],
        ...["-map", "0:v:0", "-map", "0:a:0?"],
        "-vf",
        `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},fps=30`,
        ...["-c:v", "libx264", "-preset", "veryfast", "-crf", "28"],
        ...["-maxrate", "3M", "-bufsize", "3M", "-pix_fmt", "yuv420p"],
        ...["-c:a", "aac", "-b:a", "96k", "-map_metadata", "-1"],
        ...["-movflags", "+faststart", "-threads", "2", "-f", "mp4", part],
      ],
      { timeout: 5 * 60_000, windowsHide: true },
    );
    await rm(raw, { force: true });
  } else {
    const url = ref.startsWith("p")
      ? `https://images.pexels.com/photos/${ref.slice(1)}/pexels-photo-${ref.slice(1)}.jpeg?auto=compress&cs=tinysrgb&w=${width}&h=${height}&fit=crop`
      : `https://picsum.photos/id/${ref}/${width}/${height}.webp`;
    await writeFile(part, Buffer.from(await (await get(url)).arrayBuffer()));
  }
  await rename(part, target);
}

async function pool(items, size, work) {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (queue.length) await work(queue.shift());
    }),
  );
}

// Танҳо файлҳои намерасидаро меорад, пас такрори фармон аз ҷои қатъшуда давом мекунад.
export async function downloadFiles(log = console.log) {
  await mkdir(FOLDER, { recursive: true });
  const missing = listFiles().filter(
    ({ name }) => !existsSync(path.join(FOLDER, name)),
  );
  const failed = [];
  const attempt = async (file) => {
    for (let left = 3; left; left -= 1)
      try {
        return await download(file);
      } catch (error) {
        await rm(path.join(FOLDER, `${file.name}.part`), { force: true }).catch(
          () => {},
        );
        if (left === 1) failed.push(`${file.name}: ${error.message}`);
      }
  };
  if (missing.length) log(`Скачат: ${missing.length} файл…`);
  const isVideo = ({ ref }) => ref.startsWith("v");
  await Promise.all([
    pool(
      missing.filter((file) => !isVideo(file)),
      8,
      attempt,
    ),
    pool(missing.filter(isVideo), 5, attempt),
  ]);
  if (failed.length)
    throw new Error(
      `${failed.length} файл нарасид, фармонро такрор кунед:\n${failed.join("\n")}`,
    );
}

export async function writeCredits() {
  await mkdir(FOLDER, { recursive: true });
  const authors = new Map();
  for (let page = 1; page <= 11; page += 1)
    for (const row of await (
      await get(`https://picsum.photos/v2/list?page=${page}&limit=100`)
    ).json())
      authors.set(row.id, row);
  const rows = listFiles().map(({ ref, name }) => {
    if (ref.startsWith("v"))
      return `| ${name} | Pexels | https://www.pexels.com/video/${ref.slice(1)}/ |`;
    if (ref.startsWith("p"))
      return `| ${name} | Pexels | https://www.pexels.com/photo/${ref.slice(1)}/ |`;
    const { author, url } = authors.get(ref);
    return `| ${name} | ${author}, Unsplash | ${url} |`;
  });
  await writeFile(
    path.join(FOLDER, "CREDITS.md"),
    `# Манбаъҳои акс ва видео

Файлҳо танҳо барои маълумоти санҷишӣ истифода мешаванд. Литсензия: [Unsplash](https://unsplash.com/license) ва [Pexels](https://www.pexels.com/license/), ҳарду ройгон. Аксҳои Unsplash тавассути [Lorem Picsum](https://picsum.photos) гирифта шудаанд. Номи муаллифони Pexels дар саҳифаи худи файл аст.

| Файл | Муаллиф | Саҳифа |
|---|---|---|
${rows.join("\n")}
`,
  );
}
