// Reels-и тайёр барои санҷишҳои 010: як видео воқеан бор мешавад, дигарон нусхаи онанд.
import crypto from "node:crypto";
import { copyFile, mkdtemp, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { expect } from "@playwright/test";
import { loadConfig } from "../server/src/config.js";
import { makeVideo } from "../server/tests/helpers/env.js";
import { signIn } from "./helpers.js";
import { addAccount, addFollow, db } from "./people.js";

export { addAccount, addFollow, db } from "./people.js";
export { button } from "./posts.js";
export { signIn } from "./helpers.js";

export const shot = (page, name) =>
  process.env.EVIDENCE &&
  page.screenshot({ path: `changes/010-reels/evidence/${name}.png` });

const make = async (name, args) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "e2e-reel-"));
  return readFile(await makeVideo(dir, name, args.split(" ")));
};
// Видеои амудӣ бо садо. seconds: дарозӣ.
export const clip = async (seconds = 6, size = "360x640") => ({
  name: "reel.mp4",
  mimeType: "video/mp4",
  durationMs: seconds * 1000,
  buffer: await make(
    "v.mp4",
    `-f lavfi -i testsrc=s=${size}:r=10:d=${seconds} -f lavfi -i sine=d=${seconds} -pix_fmt yuv420p -c:v libx264 -g 10 -c:a aac -shortest`,
  ),
});
export const tone = async (seconds = 5, name = "tone.wav") => ({
  name,
  mimeType: "audio/wav",
  buffer: await make(
    name,
    `-f lavfi -i sine=frequency=880:duration=${seconds}`,
  ),
});

export const call = async (page, method, url, data) => {
  const res = await page.request[method](`/api${url}`, {
    headers: { "idempotency-key": crypto.randomUUID() },
    ...(data && { data }),
  });
  if (!res.ok()) throw new Error(`${url}: ${await res.text()}`);
  return res.status() === 204 ? null : res.json();
};
export async function upload(page, kind, { mimeType, buffer, durationMs }) {
  const { id } = await call(page, "post", "/uploads/init", {
    kind,
    mimeType,
    byteSize: buffer.length,
    durationMs,
  });
  const res = await page.request.put(`/api/uploads/${id}/content`, {
    headers: { "content-type": mimeType },
    data: buffer,
  });
  if (!res.ok()) throw new Error(await res.text());
  return id;
}
export async function ready(page, id) {
  let reel;
  await expect
    .poll(async () => (reel = await call(page, "get", `/reels/${id}`)).state, {
      timeout: 30_000,
    })
    .toBe("PUBLISHED");
  return reel;
}
// Нашри воқеӣ аз номи owner.
export async function publishReel(page, owner, body = {}, file) {
  await signIn(page, owner.username);
  const mediaId = await upload(page, "reel", file ?? (await clip()));
  const { id } = await call(page, "post", "/reels", { mediaId, ...body });
  return ready(page, id);
}

const { mediaRoot } = loadConfig(process.env);
// Reel-и нав бо нусхаи файлҳои sample, бе коркард: барои рӯйхатҳои дароз.
export async function copyReel(sample, author, data = {}) {
  const media = await db.media.findFirstOrThrow({
    where: { postId: sample.id },
  });
  const { id: _id, postId: _post, createdAt: _at, ...rest } = media;
  for (const key of ["objectKey", "displayKey", "posterKey"]) {
    if (!rest[key]) continue;
    const name = `${crypto.randomUUID()}${path.extname(rest[key])}`;
    await copyFile(path.join(mediaRoot, rest[key]), path.join(mediaRoot, name));
    rest[key] = name;
  }
  const { topics = [], ...fields } = data;
  return db.post.create({
    data: {
      authorId: author.id,
      kind: "REEL",
      state: "PUBLISHED",
      publishedAt: new Date(),
      aspect: 0.5625,
      topics: { create: topics.map((topic) => ({ topic })) },
      ...fields,
      media: { create: { ...rest, ownerId: author.id } },
    },
  });
}

// Муаллиф бо count Reel ва хонанда, ки ба ӯ обуна аст. Аввал навтарин меояд: «рӯз 1».
export async function world(browser, count = 3, { viewport, ...context } = {}) {
  const author = await addAccount("maker");
  const reader = await addAccount("viewer");
  await addFollow(reader, author);
  const made = await browser.newPage();
  const sample = await publishReel(made, author, { caption: `рӯз ${count}` });
  await made.close();
  const reels = [sample];
  for (let i = count - 1; i > 0; i -= 1)
    reels.unshift(
      await copyReel(sample, author, {
        caption: `рӯз ${i}`,
        publishedAt: new Date(Date.now() + (count - i) * 1000),
      }),
    );
  const page = await (
    await browser.newContext({
      viewport: viewport ?? { width: 1280, height: 900 },
      ...context,
    })
  ).newPage();
  await signIn(page, reader.username);
  return { author, reader, reels, page };
}

export const current = (page) =>
  page.locator('article[data-reel][aria-current="true"]');
export const film = (page) => current(page).locator("video");
export const tab = (page, name) =>
  page
    .getByRole("group", { name: "Reels" })
    .getByRole("button", { name, exact: true });
// Табҳо танҳо дар телефонанд, дар компютер бахш аз суроға кушода мешавад.
export const openTab = (page, name) => page.goto(`/reels?tab=${name}`);
export const following = async (page) => {
  await openTab(page, "following");
  await expect(film(page)).toBeVisible();
};
// Ҳаракат ба Reel-и дигар анҷом ёфт.
export const settled = (page) =>
  expect
    .poll(async () => {
      const read = () =>
        page.locator("[data-list]").evaluate((el) => el.scrollTop);
      const top = await read();
      await page.waitForTimeout(120);
      const height = await page
        .locator("[data-list]")
        .evaluate((el) => el.clientHeight);
      return top === (await read()) && top % height < 1;
    })
    .toBe(true);
export const playing = (page, value = true) =>
  expect
    .poll(() => film(page).evaluate((v) => !v.paused && v.currentTime > 0))
    .toBe(value);
export const paused = (page) =>
  expect.poll(() => film(page).evaluate((v) => v.paused)).toBe(true);
