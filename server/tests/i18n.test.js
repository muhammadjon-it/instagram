import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { pickLocale } from "../../client/src/shared/i18n/locale.ts";
import { formatDate, months } from "../../client/src/shared/i18n/dates.ts";

const client = new URL("../../client/src/", import.meta.url);
const features = await readdir(new URL("features/", client));
const files = [
  "shared/i18n/common.ts",
  "shared/i18n/errors.ts",
  ...features.map((name) => `features/${name}/messages.ts`),
];
const load = async (file) => (await import(new URL(file, client))).default;

// Рӯйхати ҳамаи калидҳо бо навъашон: "login.title:string".
const shape = (value, path = "") =>
  typeof value === "object"
    ? Object.entries(value)
        .flatMap(([key, item]) => shape(item, path ? `${path}.${key}` : key))
        .sort()
    : [`${path}:${typeof value}`];
const empty = (value) =>
  Object.values(value).some((item) =>
    typeof item === "object" ? empty(item) : item === "",
  );

test("[002-AC33] first visit uses the browser language or Tajik", () => {
  const cases = [
    [undefined, "ru-RU,ru;q=0.9,en;q=0.8", "ru"],
    [undefined, "EN-us", "en"],
    [undefined, "tg", "tg"],
    [undefined, "de-DE,ru;q=0.9", "tg"],
    [undefined, null, "tg"],
    [undefined, "", "tg"],
  ];
  for (const [saved, browser, expected] of cases)
    assert.equal(pickLocale(saved, browser), expected, String(browser));
});

test("[002-AC36] saved choice wins over the browser, a broken one does not", () => {
  assert.equal(pickLocale("en", "ru"), "en");
  assert.equal(pickLocale("xx", "ru"), "ru");
  assert.equal(pickLocale("toString", "ru"), "ru");
});

test("[002-AC16] every text exists in all three languages", async () => {
  for (const file of files) {
    const { tg, ru, en } = await load(file);
    assert.deepEqual(shape(ru), shape(tg), `${file}: ru`);
    assert.deepEqual(shape(en), shape(tg), `${file}: en`);
    for (const part of [tg, ru, en]) assert.ok(!empty(part), file);
  }
});

test("[002-AC16] every server error has a text", async () => {
  const { tg } = await load("shared/i18n/errors.ts");
  const src = new URL("../src/", import.meta.url);
  const codes = new Set(["errors.apiUnavailable"]);
  for (const file of await readdir(src, { recursive: true })) {
    if (!file.endsWith(".js")) continue;
    const text = await readFile(new URL(file.replaceAll("\\", "/"), src));
    for (const [, code] of String(text).matchAll(
      /(?:appError|tooMany|fail)\([^"()]*"([A-Z_]+)"|error: "([A-Z_]+)"/g,
    ))
      if (code)
        codes.add(
          `errors.${code.toLowerCase().replace(/_(.)/g, (_, c) => c.toUpperCase())}`,
        );
    for (const [key] of String(text).matchAll(/errors\.(?!js")[a-z]\w+(?=")/g))
      codes.add(key);
  }
  for (const key of ["codeInvalid", "codeExpired", "codeAttemptsExceeded"])
    codes.add(`errors.${key}`);
  assert.ok(codes.size > 20, `found ${codes.size}`);
  const missing = [...codes].filter((key) => !tg[key.slice(7)]);
  assert.deepEqual(missing, []);
});

test("[002-AC16] dates are written in the chosen language", () => {
  const date = new Date(2026, 11, 24);
  assert.equal(formatDate(date, "tg"), "24 декабри 2026");
  assert.equal(formatDate(date, "ru"), "24 декабря 2026");
  assert.equal(formatDate(date, "en"), "December 24, 2026");
  for (const names of Object.values(months))
    assert.equal(new Set(names).size, 12);
});
