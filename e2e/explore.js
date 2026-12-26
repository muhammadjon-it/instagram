// Лентаҳо, Explore ва тавсияҳо барои санҷишҳои 012.
import { expect } from "@playwright/test";
import { signIn } from "./helpers.js";
import { addAccount, db, publish } from "./people.js";
import { photo } from "./posts.js";
import { copyReel } from "./reels.js";

export { signIn } from "./helpers.js";
export { addAccount, addFollow, db, publish } from "./people.js";
export { button, cards, film, photo } from "./posts.js";
export { clip, copyReel, publishReel } from "./reels.js";

export const shot = (page, name) =>
  process.env.EVIDENCE &&
  page.screenshot({
    path: `changes/012-explore-recommendations/evidence/${name}.png`,
  });

// Аксҳои дар экран буда кушода шуданд. Дигаронро браузер баъдтар мегирад (loading="lazy").
export const loaded = (page) =>
  expect
    .poll(() =>
      page.evaluate(() =>
        [...document.images].every((image) => {
          const { top, bottom } = image.getBoundingClientRect();
          return (
            image.naturalWidth > 0 || bottom < 0 || top > window.innerHeight
          );
        }),
      ),
    )
    .toBe(true);

export const link = (scope, name) =>
  scope.getByRole("link", { name, exact: true });
export const item = (page, name) =>
  page.getByRole("menuitem", { name, exact: true });
// Дар Home таб нест: лента бе боркунии нави саҳифа, танҳо бо суроға иваз мешавад.
export const openFeed = (page, variant) =>
  page.evaluate(
    (url) => window.next.router.push(url),
    variant ? `/?variant=${variant}` : "/",
  );
export const filters = (page) =>
  page.getByRole("navigation", { name: "Filters" });
export const grid = (page) =>
  page.getByRole("region", { name: "Suggested posts" });
export const tiles = (page) => grid(page).getByRole("listitem");
export const tile = (page, { id }) => grid(page).locator(`[data-post="${id}"]`);

// Маводи санҷишҳои пешина дар тавсия намебарояд: муаллифонашон муваққатан Private мешаванд.
let closed = [];
export async function closeOthers() {
  const rows = await db.account.findMany({
    where: { visibility: "PUBLIC" },
    select: { id: true },
  });
  closed.push(...rows.map(({ id }) => id));
  await db.account.updateMany({ data: { visibility: "PRIVATE" } });
}
export async function openOthers() {
  await db.account.updateMany({
    where: { id: { in: closed } },
    data: { visibility: "PUBLIC" },
  });
  closed = [];
  await db.$disconnect();
}

const MINUTE = 60_000;
// Посте, ки ҳамон файлро дорад, бе боркунӣ. age: чанд дақиқа пеш нашр шуд.
export const copyPost = (sample, author, { age = 0, ...data } = {}) =>
  copyReel(sample, author, {
    kind: "POST",
    aspect: 0.8,
    publishedAt: new Date(Date.now() - age * MINUTE),
    ...data,
  });

// Муаллифи Public бо як пости воқеӣ ва боз count - 1 нусха, аз нав ба кӯҳна.
export async function maker(page, count = 1, data = {}) {
  const author = await addAccount("maker");
  const id = await publish(page, author, [await photo(400, 500)], {
    caption: "пост 1",
  });
  const first = { id };
  const { topics = [] } = data;
  await db.post.update({
    where: { id },
    data: { topics: { create: topics.map((topic) => ({ topic })) } },
  });
  const posts = [first];
  for (let age = 1; age < count; age += 1)
    posts.push(
      await copyPost(first, author, {
        age,
        caption: `пост ${age + 1}`,
        ...data,
      }),
    );
  return { author, posts };
}

export async function visitor(browser, who, options = {}) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    ...options,
  });
  const page = await context.newPage();
  await signIn(page, who.username);
  return page;
}
