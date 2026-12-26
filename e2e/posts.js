// Файлҳо ва постҳои тайёр барои санҷишҳои 004.
import { expect } from "@playwright/test";
import { mkdtemp, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { makeImage, makeVideo } from "../server/tests/helpers/env.js";
import { db } from "./people.js";

export const button = (scope, name) =>
  scope.getByRole("button", { name, exact: true });
// Постҳои обунаҳо ва саҳифаи пост. Тавсияҳои лента аз тестҳои дигар меоянд, онҳо: suggested.
export const cards = (page) => page.locator("article:not([data-suggested])");
export const suggested = (page) => page.locator("article[data-suggested]");
export const photo = async (width = 400, height = 400, name = "a.jpg") => ({
  name,
  mimeType: "image/jpeg",
  buffer: await makeImage(width, height),
});
export async function film(args) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "e2e-video-"));
  const file = await makeVideo(dir, "v.mp4", args.split(" "));
  return {
    name: "v.mp4",
    mimeType: "video/mp4",
    durationMs: 4000,
    buffer: await readFile(file),
  };
}
export const video = () =>
  film(
    "-f lavfi -i testsrc=s=320x320:r=10:d=4 -f lavfi -i sine=d=4 -pix_fmt yuv420p -c:v libx264 -c:a aac -shortest",
  );

// Лентаи пур бе коркарди файл: ҳамон акс дар базаи санҷиш нусха мешавад.
export async function fill(author, sample, count) {
  const media = await db.media.findFirst({ where: { postId: sample } });
  for (let i = 0; i < count; i += 1) {
    const { id: _, objectKey, displayKey, postId, ...copy } = media;
    const post = await db.post.create({
      data: {
        authorId: author.id,
        caption: `пост ${i}`,
        state: "PUBLISHED",
        aspect: 1,
        publishedAt: new Date(Date.now() - (i + 1) * 60_000),
      },
    });
    await db.media.create({ data: { ...copy, postId: post.id } });
  }
}

// Ҳама аксҳои саҳифа кушода шуданд: пеш аз скриншот.
export const loaded = (page) =>
  expect
    .poll(() =>
      page.evaluate(() =>
        [...document.images].every((image) => image.naturalWidth > 0),
      ),
    )
    .toBe(true);
