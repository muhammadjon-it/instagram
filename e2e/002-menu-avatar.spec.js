import crypto from "node:crypto";
import { expect, test } from "@playwright/test";
import { makeImage } from "../server/tests/helpers/env.js";
import { signIn } from "./helpers.js";
import { addAccount, db } from "./people.js";

// Скриншотҳо барои evidence танҳо бо EVIDENCE=папка нав мешаванд.
const { EVIDENCE } = process.env;
const shot = (page, info, name) =>
  page.screenshot({
    path: EVIDENCE ? `${EVIDENCE}/${name}.png` : info.outputPath(`${name}.png`),
  });

test.afterAll(() => db.$disconnect());

async function uploadPhoto(page) {
  const buffer = await makeImage(600, 800);
  const headers = () => ({ "idempotency-key": crypto.randomUUID() });
  const init = await page.request.post("/api/uploads/init", {
    headers: headers(),
    data: { kind: "avatar", mimeType: "image/jpeg", byteSize: buffer.length },
  });
  const { id } = await init.json();
  await page.request.put(`/api/uploads/${id}/content`, {
    headers: { ...headers(), "content-type": "image/jpeg" },
    data: buffer,
  });
  await page.request.post(`/api/uploads/${id}/complete`, {
    headers: headers(),
  });
  await expect
    .poll(async () => {
      const res = await page.request.get(`/api/uploads/${id}`);
      return (await res.json()).state;
    })
    .toBe("PUBLISHED");
  return id;
}

const box = async (locator) => {
  const { x, y, width, height } = await locator.boundingBox();
  return { width, height, cx: x + width / 2, cy: y + height / 2 };
};

// Ҳалқа дар span-и гирди аватар аст: он бояд бо аватар якхела бошад, ва аватар дар хати иконкаҳо.
async function checkAvatar(nav, letter) {
  const link = nav.getByRole("link", { name: "Profile" });
  const avatar = link.locator("span[aria-hidden=true]").first();
  if (letter) {
    await expect(avatar.locator("img")).toHaveCount(0);
    await expect(avatar).toHaveText(letter, { ignoreCase: true });
  } else
    await expect
      .poll(() => avatar.locator("img").evaluate((img) => img.naturalWidth > 0))
      .toBe(true);
  const face = await box(avatar);
  const ring = await box(avatar.locator(".."));
  const item = await box(link);
  const icon = await box(
    nav.getByRole("link", { name: "Home" }).locator("svg"),
  );
  expect({ width: face.width, height: face.height }).toEqual({
    width: 24,
    height: 24,
  });
  expect(ring).toEqual(face);
  expect(face.cy).toBeCloseTo(item.cy, 0);
  return { face, item, icon };
}

for (const [who, photo] of [
  ["no photo", () => null],
  ["photo", uploadPhoto],
  ["missing file", () => "no-such-media"],
  ["empty address", () => ""],
]) {
  test(`[002-AC42] [002-AC18] menu avatar is a centred circle: ${who}`, async ({
    page,
  }, info) => {
    const me = await addAccount("menuface");
    await page.setViewportSize({ width: 1280, height: 900 });
    await signIn(page, me.username);
    await db.profile.update({
      where: { accountId: me.id },
      data: { avatarMediaId: await photo(page) },
    });
    await page.goto(`/${me.username}`);
    const nav = page.getByRole("navigation", { name: "Main menu" });
    const letter = who === "photo" ? null : me.username[0];
    const slug = who.replace(" ", "-");

    await page.mouse.move(700, 500);
    await expect.poll(async () => (await nav.boundingBox()).width).toBe(72);
    const closed = await checkAvatar(nav, letter);
    expect(closed.face.cx).toBeCloseTo(closed.icon.cx, 0);
    await shot(page, info, `menu-avatar-${slug}-closed`);

    await nav.hover();
    await expect.poll(async () => (await nav.boundingBox()).width).toBe(238);
    const open = await checkAvatar(nav, letter);
    expect(open.face.cx).toBeCloseTo(open.icon.cx, 0);
    await shot(page, info, `menu-avatar-${slug}-open`);

    await page.setViewportSize({ width: 390, height: 844 });
    await checkAvatar(nav, letter);
    await shot(page, info, `menu-avatar-${slug}-phone`);
  });
}
