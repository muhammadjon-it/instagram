import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import ffmpeg from "@ffmpeg-installer/ffmpeg";
import { makeAccount, makeVideo, startStack } from "./env.js";

const run = promisify(execFile);
const lavfi = (source) => ["-f", "lavfi", "-i", source];
const H264 = ["-c:v", "libx264", "-pix_fmt", "yuv420p"];

// Сервер бо чанд ҳисоб ва ёрдамчиҳо барои санҷишҳои Reels.
export async function startReels(options = {}) {
  const s = await startStack(options);
  const dir = await mkdtemp(path.join(os.tmpdir(), "reels-"));
  let clock = Date.parse("2026-12-01T00:00:00Z");
  const api = async (who, method, url, body, status = 200) => {
    const res = await s.call(who.id, method, `/api${url}`, body);
    if (res.status !== status)
      throw new Error(
        `${method} ${url}: ${res.status} ${JSON.stringify(res.body)}`,
      );
    return res.body;
  };
  const w = {
    s,
    dir,
    db: s.db,
    api,
    status: async (who, method, url, body) =>
      (await s.call(who.id, method, `/api${url}`, body)).status,
    code: async (who, method, url, body) => {
      const res = await s.call(who.id, method, `/api${url}`, body);
      return [res.status, res.body.code];
    },
    person: (name, visibility) => makeAccount(s.db, name, visibility),
    follow: (from, to, state = "ACCEPTED") =>
      s.db.follow.create({
        data: { followerId: from.id, followingId: to.id, status: state },
      }),
    async friends(a, b) {
      await w.follow(a, b);
      await w.follow(b, a);
    },
    // Пости нашршуда бе файл. video: якто видео ба ҷойи акс.
    post: (author, { topics = [], tags = [], video, ...data } = {}) =>
      s.db.post.create({
        data: {
          authorId: author.id,
          state: "PUBLISHED",
          createdAt: new Date((clock += 1000)),
          publishedAt: new Date(clock),
          topics: { create: topics.map((topic) => ({ topic })) },
          tags: { create: tags.map((tag) => ({ tag })) },
          media: {
            create: {
              ownerId: author.id,
              kind: "post",
              mimeType: video ? "video/mp4" : "image/webp",
              byteSize: 1,
              durationMs: video ? 10_000 : null,
              state: "PUBLISHED",
              position: 0,
              objectKey: `post-${clock}`,
              posterKey: video ? `poster-${clock}` : null,
            },
          },
          ...data,
        },
        include: { media: true },
      }),
    // Ҳамаи саҳифаҳои як рӯйхат.
    async all(who, url, key) {
      const items = [];
      let cursor = "";
      do {
        const page = await api(
          who,
          "GET",
          `${url}${url.includes("?") ? "&" : "?"}cursor=${cursor}`,
        );
        items.push(...page[key]);
        cursor = page.nextCursor;
      } while (cursor);
      return items;
    },
    // Reel-и нашршуда бе файл: барои рӯйхатҳо ва ҳуқуқ.
    reel: (author, { topics = [], tags = [], ...data } = {}) =>
      s.db.post.create({
        data: {
          authorId: author.id,
          kind: "REEL",
          state: "PUBLISHED",
          createdAt: new Date((clock += 1000)),
          publishedAt: new Date(clock),
          topics: { create: topics.map((topic) => ({ topic })) },
          tags: { create: tags.map((tag) => ({ tag })) },
          media: {
            create: {
              ownerId: author.id,
              kind: "reel",
              mimeType: "video/mp4",
              byteSize: 1,
              durationMs: 10_000,
              state: "PUBLISHED",
              position: 0,
              posterKey: `poster-${clock}`,
              objectKey: `video-${clock}`,
            },
          },
          ...data,
        },
        include: { media: true },
      }),
    // Видео аз қисмҳои якранга, ҳар кадом 1 сония, бо садои hz.
    async clip(colors, { hz = 0, size = "180x320" } = {}) {
      const file = await makeVideo(
        dir,
        `${colors.join("")}-${hz}-${Math.random()}.mp4`,
        [
          ...colors.flatMap((color) =>
            lavfi(`color=${color}:size=${size}:rate=10:duration=1`),
          ),
          ...(hz
            ? lavfi(`sine=frequency=${hz}:duration=${colors.length}`)
            : []),
          "-filter_complex",
          `${colors.map((_, i) => `[${i}:v]`).join("")}concat=n=${colors.length}[v]`,
          "-map",
          "[v]",
          ...(hz ? ["-map", `${colors.length}:a`, "-c:a", "aac"] : []),
          ...H264,
        ],
      );
      return readFile(file);
    },
    async tone(hz, seconds, name = "wav") {
      return readFile(
        await makeVideo(dir, `${hz}-${seconds}-${Math.random()}.${name}`, [
          ...lavfi(`sine=frequency=${hz}:duration=${seconds}`),
        ]),
      );
    },
    async image(color) {
      return readFile(
        await makeVideo(dir, `${color}-${Math.random()}.png`, [
          ...lavfi(`color=${color}:size=400x400`),
          "-frames:v",
          "1",
        ]),
      );
    },
    async put(who, kind, mimeType, bytes) {
      const res = await s.put(who.id, kind, mimeType, bytes);
      if (res.status !== 200) throw new Error(JSON.stringify(res));
      return res.id;
    },
    // Роҳи пурра: боргузорӣ, POST /api/reels ва коркард.
    async publish(who, bytes, body = {}) {
      const mediaId = await w.put(who, "reel", "video/mp4", bytes);
      const made = await api(who, "POST", "/reels", { mediaId, ...body }, 201);
      await s.pipeline.idle();
      return api(who, "GET", `/reels/${made.id}`);
    },
    async addAudio(who, bytes, title = "Суруд") {
      const mediaId = await w.put(who, "audio", "audio/wav", bytes);
      const audio = await api(who, "POST", "/audio", { mediaId, title }, 201);
      await s.pipeline.idle();
      return audio;
    },
    fetch: (who, url, headers = {}) =>
      fetch(s.base + url, { headers: { "x-test-user": who.id, ...headers } }),
    async save(who, url, name) {
      const res = await w.fetch(who, url);
      if (!res.ok) throw new Error(`${url}: ${res.status}`);
      const file = path.join(dir, name);
      const { writeFile } = await import("node:fs/promises");
      await writeFile(file, Buffer.from(await res.arrayBuffer()));
      return file;
    },
    async close() {
      await s.close();
      await rm(dir, { recursive: true, force: true });
    },
  };
  return w;
}

// Ранги миёнаи қисми кадр: red, blue, lime… at — сония, side: left ё right.
export async function colorAt(file, at = 0, side = "") {
  const half = side ? `crop=iw/2:ih:${side === "left" ? "0" : "iw/2"}:0,` : "";
  const { stdout } = await run(
    ffmpeg.path,
    [
      "-v",
      "error",
      ...(at ? ["-ss", String(at)] : []),
      "-i",
      file,
      "-frames:v",
      "1",
      "-vf",
      `${half}scale=1:1,format=rgb24`,
      "-f",
      "rawvideo",
      "pipe:1",
    ],
    { encoding: "buffer" },
  );
  const [r, g, b] = stdout;
  const names = { red: [255, 0, 0], blue: [0, 0, 255], lime: [0, 255, 0] };
  return (
    Object.entries(names).find(([, rgb]) =>
      rgb.every((value, i) => Math.abs(value - [r, g, b][i]) < 60),
    )?.[0] ?? `rgb(${r},${g},${b})`
  );
}

// Баландии миёнаи як басомад дар файл, децибел.
export async function loudness(file, hz, { from = 0, seconds = 0.5 } = {}) {
  const { stderr } = await run(ffmpeg.path, [
    "-ss",
    String(from),
    "-t",
    String(seconds),
    "-i",
    file,
    "-vn",
    "-af",
    `bandpass=f=${hz}:width_type=h:w=40,bandpass=f=${hz}:width_type=h:w=40,volumedetect`,
    "-f",
    "null",
    "-",
  ]);
  return Number(/mean_volume: (-?[\d.]+|-inf) dB/.exec(stderr)?.[1]);
}
