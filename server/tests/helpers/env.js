import { execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import crypto from "node:crypto";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { PrismaClient } from "@prisma/client";
import ffmpeg from "@ffmpeg-installer/ffmpeg";
import { localDatabaseUrl } from "../../../prisma/local.mjs";
import { loadConfig } from "../../src/config.js";
import { createStack } from "../../src/server.js";

const run = promisify(execFile);

// Санҷишҳо ҳеҷ гоҳ ба базаи корӣ даст намерасонанд: номи база ҳамеша бо _test тамом мешавад.
export function testDatabaseUrl() {
  const url = new URL(localDatabaseUrl());
  // Ҳар файли санҷиш базаи худро дорад, то файлҳо ҳамзамон кор кунанд.
  const file = path
    .basename(process.argv[1], ".test.js")
    .replace(/[^a-z0-9]/gi, "_");
  url.pathname += `_${file}_test`;
  return url.href;
}

export async function openTestDb({ clean = true } = {}) {
  const url = testDatabaseUrl();
  const db = new PrismaClient({ datasources: { db: { url } } });
  const empty = () =>
    db.$executeRawUnsafe(
      'TRUNCATE "Account", "Conversation", "EmailChallenge", "LoginThrottle" CASCADE',
    );
  // Пеш аз migration: маълумоти санҷиши пешина набояд ба он халал расонад. Базаи нав ҳанӯз ҷадвал надорад.
  if (clean) await empty().catch(() => {});
  await run(
    process.execPath,
    ["node_modules/prisma/build/index.js", "migrate", "deploy"],
    { env: { ...process.env, DATABASE_URL: url } },
  );
  if (clean) await empty();
  return db;
}

// Дар санҷишҳо сарлавҳаи x-test-user ҷойи сессияи 002-ро мегирад.
export const testAuth = async (headers) =>
  headers["x-test-user"]
    ? { accountId: headers["x-test-user"], sessionId: "test" }
    : null;

const CREATES = new Set([
  "/api/uploads/init",
  "/api/posts",
  "/api/stories",
  "/api/reels",
  "/api/comments",
]);

export async function startStack(options = {}) {
  const db = options.db ?? (await openTestDb());
  const root =
    options.root ?? (await mkdtemp(path.join(os.tmpdir(), "instagram-it-")));
  const logs = [];
  // Санҷишҳо ҳеҷ гоҳ паёми воқеӣ намефиристанд.
  const mails = [];
  const mailer = { send: async (mail) => void mails.push(mail) };
  const texts = [];
  const sms = { send: async (message) => void texts.push(message) };
  const stack = createStack({
    authenticate: testAuth,
    write: (line) => logs.push(line),
    mailer,
    sms,
    ...options,
    db,
    config: { ...loadConfig({}), ...options.config, mediaRoot: root },
  });
  await new Promise((resolve) => stack.server.listen(0, "127.0.0.1", resolve));
  const { port } = stack.server.address();
  const base = `http://127.0.0.1:${port}`;
  return {
    ...stack,
    db,
    root,
    logs,
    mails,
    mailer,
    texts,
    base,
    port,
    async call(user, method, url, body, headers = {}) {
      const key =
        method === "POST" && CREATES.has(url)
          ? { "idempotency-key": crypto.randomUUID() }
          : {};
      const res = await fetch(base + url, {
        method,
        headers: {
          ...key,
          ...(user ? { "x-test-user": user } : {}),
          ...(body !== undefined ? { "content-type": "application/json" } : {}),
          ...headers,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return {
        status: res.status,
        body: await res.json(),
        cookies: res.headers.getSetCookie(),
      };
    },
    // Файли фиристодашуда, вале ба навбати коркард нагузошташуда: барои пост (POST /api/posts онро мегузорад).
    async put(user, kind, mimeType, bytes, durationMs) {
      const init = await this.call(user, "POST", "/api/uploads/init", {
        kind,
        mimeType,
        byteSize: bytes.length,
        durationMs,
      });
      if (init.status !== 201) return init;
      const { id } = init.body;
      const put = await fetch(`${base}/api/uploads/${id}/content`, {
        method: "PUT",
        headers: { "x-test-user": user },
        body: bytes,
      });
      if (put.status !== 200)
        return { status: put.status, body: await put.json(), id };
      return { status: put.status, id };
    },
    async upload(user, kind, mimeType, bytes, durationMs) {
      const sent = await this.put(user, kind, mimeType, bytes, durationMs);
      if (sent.status !== 200) return sent;
      const { id } = sent;
      return {
        ...(await this.call(user, "POST", `/api/uploads/${id}/complete`)),
        id,
      };
    },
    async close({ keep = false } = {}) {
      await stack.close();
      if (!keep) {
        await db.$disconnect();
        await rm(root, { recursive: true, force: true });
      }
    },
  };
}

export const makeAccount = (db, username, visibility = "PUBLIC") =>
  db.account.create({
    data: {
      username,
      email: `${username}@example.test`,
      passwordHash: "HASH-SECRET",
      visibility,
      profile: { create: {} },
    },
  });

export async function makeVideo(dir, name, args) {
  const file = path.join(dir, name);
  await run(ffmpeg.path, ["-y", "-v", "error", ...args, file]);
  return file;
}

// Акси пур аз нуқтаҳои тасодуфӣ (JPEG ё WebP), то фишурдан ҳис шавад.
export async function makeImage(
  width,
  height,
  { quality = 5, format = "mjpeg" } = {},
) {
  const codec =
    format === "webp"
      ? ["-c:v", "libwebp", "-quality", "1"]
      : ["-c:v", "mjpeg", "-pix_fmt", "yuvj420p", "-q:v", String(quality)];
  const { stdout } = await run(
    ffmpeg.path,
    [
      "-v",
      "error",
      "-f",
      "lavfi",
      "-i",
      `color=gray:size=${width}x${height},noise=alls=60`,
      "-frames:v",
      "1",
      ...codec,
      "-f",
      format === "webp" ? "webp" : "image2pipe",
      "pipe:1",
    ],
    { encoding: "buffer", maxBuffer: 50_000_000 },
  );
  return stdout;
}

// Ба JPEG қайди самтро мегузорад, чун камераи телефон.
export function withOrientation(jpeg, orientation) {
  const exif = Buffer.from(
    "ffe1002245786966000049492a00080000000100120103000100000001000000".padEnd(
      72,
      "0",
    ),
    "hex",
  );
  exif[28] = orientation;
  return Buffer.concat([jpeg.subarray(0, 2), exif, jpeg.subarray(2)]);
}
