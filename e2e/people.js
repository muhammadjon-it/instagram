// Аккаунтҳо ва нашрҳои тайёр барои санҷиши браузер, дар базаи алоҳидаи e2e.
import crypto from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { localDatabaseUrl } from "../prisma/local.mjs";
import { signIn, unique } from "./helpers.js";
import { DATABASE } from "./slot.js";

const url = new URL(
  localDatabaseUrl(
    process.env.LOCAL_DATABASE_URL || process.env.DATABASE_URL
      ? process.env
      : (process.loadEnvFile(".env"), process.env),
  ),
);
url.pathname += DATABASE;
export const db = new PrismaClient({ datasources: { db: { url: url.href } } });

// Пароли ҳама sanjish-2026, мисли ali.
export async function addAccount(prefix, { profile, ...data } = {}) {
  const { passwordHash } = await db.account.findUniqueOrThrow({
    where: { id: "demo_ali" },
  });
  const username = unique(prefix);
  return db.account.create({
    data: {
      username,
      email: `${username}@example.test`,
      passwordHash,
      profile: { create: { language: "en", ...profile } },
      ...data,
    },
  });
}

export const addFollow = (from, to, status = "ACCEPTED") =>
  db.follow.create({
    data: { followerId: from.id, followingId: to.id, status },
  });

// Нашри воқеӣ: файл бор мешавад, сервер онро коркард мекунад.
export async function publish(page, owner, files, { kind = "post", caption }) {
  await signIn(page, owner.username);
  const send = async (method, path, options = {}) => {
    const res = await page.request[method](`/api${path}`, {
      headers: { "idempotency-key": crypto.randomUUID() },
      ...options,
    });
    if (!res.ok()) throw new Error(`${path}: ${await res.text()}`);
    return res.json();
  };
  const ids = [];
  for (const { mimeType, buffer, durationMs } of files) {
    const { id } = await send("post", "/uploads/init", {
      data: {
        kind: kind === "reel" ? "reel" : `post-${mimeType.split("/")[0]}`,
        mimeType,
        byteSize: buffer.length,
        durationMs,
      },
    });
    await send("put", `/uploads/${id}/content`, {
      headers: { "content-type": mimeType },
      data: buffer,
    });
    // Файли пост бе complete меистад: POST /posts онро ба навбат мегузорад.
    if (kind === "reel") await send("post", `/uploads/${id}/complete`);
    ids.push(id);
  }
  const { id } = await send("post", `/${kind}s`, {
    data:
      kind === "reel"
        ? { mediaId: ids[0] }
        : { media: ids.map((id) => ({ id })), caption },
  });
  while ((await send("get", `/${kind}s/${id}`)).state === "PROCESSING")
    await new Promise((resolve) => setTimeout(resolve, 100));
  return id;
}
