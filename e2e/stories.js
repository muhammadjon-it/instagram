// Stories-и тайёр барои санҷишҳои 008: файл воқеан бор мешавад, вақт дар база иваз мешавад.
import { signIn } from "./helpers.js";
import { db } from "./people.js";
import { photo } from "./posts.js";

export const HOUR = 3_600_000;
export const shot = (page, name) =>
  process.env.EVIDENCE &&
  page.screenshot({
    path: `changes/008-stories-highlights/evidence/${name}.png`,
  });

export async function addStory(
  page,
  owner,
  { file, age = 0, postId, audience = "ALL", elements = [] } = {},
) {
  await signIn(page, owner.username);
  const send = async (method, path, options = {}) => {
    const res = await page.request[method](`/api${path}`, {
      headers: { "idempotency-key": crypto.randomUUID() },
      ...options,
    });
    if (!res.ok()) throw new Error(`${path}: ${await res.text()}`);
    return res.json();
  };
  let mediaId;
  if (!postId) {
    const { mimeType, buffer, durationMs } = file ?? (await photo(360, 640));
    ({ id: mediaId } = await send("post", "/uploads/init", {
      data: { kind: "story", mimeType, byteSize: buffer.length, durationMs },
    }));
    await send("put", `/uploads/${mediaId}/content`, {
      headers: { "content-type": mimeType },
      data: buffer,
    });
    await send("post", `/uploads/${mediaId}/complete`);
  }
  const { id } = await send("post", "/stories", {
    data: {
      ...(postId ? { postId } : { mediaId }),
      audience,
      elements: elements.map((e) => ({ x: 0.5, y: 0.5, ...e })),
    },
  });
  while ((await send("get", `/stories/${id}`)).state === "PROCESSING")
    await new Promise((resolve) => setTimeout(resolve, 100));
  if (age) {
    const publishedAt = new Date(Date.now() - age);
    await db.story.update({
      where: { id },
      data: { publishedAt, expiresAt: new Date(+publishedAt + 24 * HOUR) },
    });
  }
  return db.story.findUnique({ where: { id }, include: { elements: true } });
}

export const viewer = (page) => page.getByRole("dialog", { name: /^Stories/ });
// Ҷойи Story: «Story 1 of 2».
export const position = (page, now, all) =>
  viewer(page).getByRole("img", {
    name: `Story ${now} of ${all}`,
    exact: true,
  });
// Чанд ҳиссаи хатти Story-и ҷорӣ пур шудааст.
export const share = (page) =>
  page
    .locator("[data-bar=now] > div")
    .evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).a);
export const ring = (scope) => scope.locator("[data-ring]").first();
export const bar = (page) => page.getByRole("region", { name: "Stories" });
export const toast = (page, text) =>
  page.locator("[role=status] > p", { hasText: text });
