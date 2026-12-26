// Чатҳои тайёр барои санҷишҳои 009.
import { signIn } from "./helpers.js";
import { addAccount, addFollow, db } from "./people.js";

export const shot = (page, name) =>
  process.env.EVIDENCE &&
  page.screenshot({
    path: `changes/009-direct-sharing/evidence/${name}.png`,
  });

let number = 0;
// Дархост аз номи соҳиби context. Хато бошад, матни ҷавоб дида мешавад.
export const call = async (page, method, path, data) => {
  const res = await page.request[method](`/api${path}`, {
    headers: { "idempotency-key": crypto.randomUUID() },
    ...(data && { data }),
  });
  if (!res.ok()) throw new Error(`${path}: ${await res.text()}`);
  return res.json();
};
export const say = (page, conversationId, body, extra) =>
  call(page, "post", "/messages", {
    conversationId,
    clientMessageId: `e${Date.now()}${number++}`,
    body,
    ...extra,
  });
export const chatWith = async (page, other) =>
  (await call(page, "post", "/conversations", { accountId: other.id })).id;

// Ду нафар дар ду браузер, чат аз ҳарду тараф қабул шудааст.
export async function pair(browser, { a = {}, b = {}, accept = true } = {}) {
  const [first, second] = [
    await addAccount("amina", { profile: { displayName: "Amina" }, ...a }),
    await addAccount("bobur", { profile: { displayName: "Bobur" }, ...b }),
  ];
  const [one, two] = await Promise.all(
    [first, second].map(async (account) => {
      const context = await browser.newContext({
        viewport: { width: 1280, height: 800 },
      });
      const page = await context.newPage();
      await signIn(page, account.username);
      return page;
    }),
  );
  if (accept) {
    await addFollow(first, second);
    await addFollow(second, first);
  }
  const id = await chatWith(one, second);
  if (accept) await call(two, "post", `/conversations/${id}/accept`, {});
  return { first, second, one, two, id };
}
export const close = (...pages) =>
  Promise.all(pages.map((page) => page.context().close()));

export const chatUrl = (id) => `/direct/t/${id}`;
export const field = (page) => page.getByRole("textbox", { name: "Message" });
export const log = (page) => page.getByRole("log");
export const bubble = (page, text) =>
  log(page).locator("[data-message]").filter({ hasText: text });
// Амалҳои паём бо hover намоён мешаванд.
export async function act(page, text, name) {
  const row = log(page).locator("[data-seq]").filter({ hasText: text }).last();
  await row.hover();
  await row.getByRole("button", { name, exact: true }).click();
}
export const list = (page) =>
  page.getByRole("region", { name: "Messages" }).first();
export { db };
