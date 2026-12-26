// Ҳисобҳои Business ва рақамҳои тайёр барои санҷишҳои 011.
import { addAccount, db } from "./people.js";

export { addAccount, addFollow, db, publish } from "./people.js";
export { button, cards, fill, loaded, photo, video } from "./posts.js";
export { call, clip, publishReel } from "./reels.js";
export { signIn } from "./helpers.js";

export const shot = (page, name) =>
  process.env.EVIDENCE &&
  page.screenshot({
    path: `changes/011-business-insights/evidence/${name}.png`,
  });

export const addBusiness = (prefix, business = {}, account = {}) =>
  addAccount(prefix, {
    accountType: "BUSINESS",
    business: { create: { category: "SHOP", ...business } },
    ...account,
  });

export const viewsOf = (postId) => db.postView.count({ where: { postId } });
// Рақами як катакчаи панел аз рӯйи номаш.
export const stat = (page, name) =>
  page
    .locator("dl > div")
    .filter({ has: page.locator("dt", { hasText: new RegExp(`^${name}`) }) })
    .locator("dd");
