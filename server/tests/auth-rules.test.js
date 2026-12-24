import test from "node:test";
import assert from "node:assert/strict";
import { checkSignup } from "../src/services/authRules.js";
import { hashPassword, verifyPassword } from "../src/services/password.js";

const now = new Date("2026-12-24T12:00:00Z");
const good = {
  email: "Ali@Example.test",
  password: "gulu-bulbul",
  username: "Ali.Valiev_1",
  birthDate: "2000-02-29",
};
const codes = (change) => {
  const { fieldErrors } = checkSignup({ ...good, ...change }, now);
  return Object.fromEntries(
    Object.entries(fieldErrors ?? {}).map(([field, e]) => [field, e.code]),
  );
};

test("[002-AC9] valid form is cleaned, and the full name and language may be missing", () => {
  assert.deepEqual(checkSignup(good, now), {
    value: {
      email: "ali@example.test",
      password: "gulu-bulbul",
      username: "ali.valiev_1",
      birthDate: "2000-02-29",
      displayName: null,
      language: "tg",
    },
  });
  const { value } = checkSignup(
    { ...good, displayName: "  Алӣ  ", language: "ru" },
    now,
  );
  assert.deepEqual([value.displayName, value.language], ["Алӣ", "ru"]);
});

test("[002-AC9] every empty field is reported at once", () => {
  const required = {
    email: "REQUIRED",
    password: "REQUIRED",
    username: "REQUIRED",
    birthDate: "REQUIRED",
  };
  assert.deepEqual(
    codes({ email: " ", password: "", username: null, birthDate: undefined }),
    required,
  );
});

test("[002-AC9] wrong email, date, name and language are refused", () => {
  for (const email of [
    "ali",
    "ali@",
    "ali@example",
    "a b@example.test",
    "a@b.test\nBcc: x@y.test",
    "a@-b.test",
    7,
  ])
    assert.deepEqual(codes({ email }), { email: "INVALID" }, String(email));
  assert.deepEqual(codes({ email: `${"a".repeat(250)}@b.test` }), {
    email: "TOO_LONG",
  });
  for (const birthDate of [
    "2001-02-29",
    "29.02.2000",
    "2027-01-01",
    "1899-12-31",
    20000229,
  ])
    assert.deepEqual(
      codes({ birthDate }),
      { birthDate: "INVALID" },
      String(birthDate),
    );
  assert.deepEqual(codes({ displayName: "a".repeat(65) }), {
    displayName: "TOO_LONG",
  });
  for (const displayName of ["a\u0000b", "\ud800", 5])
    assert.deepEqual(codes({ displayName }), { displayName: "INVALID" });
  assert.deepEqual(codes({ language: "de" }), { language: "INVALID" });
});

test("[002-AC30] username rules", () => {
  assert.deepEqual(codes({ username: "a".repeat(30) }), {});
  assert.deepEqual(codes({ username: "a".repeat(31) }), {
    username: "TOO_LONG",
  });
  // Аломати охирин Kelvin аст: toLowerCase онро ба k-и лотинӣ мегардонад.
  for (const username of [
    "алӣ",
    "a-b",
    "a b",
    "a@b",
    "\u212Aate",
  ])
    assert.deepEqual(codes({ username }), { username: "INVALID" }, username);
  for (const username of [".ali", "ali.", "a..b"])
    assert.deepEqual(codes({ username }), { username: "DOTS" }, username);
  for (const username of ["_ali_", "a.b.c", "7"])
    assert.deepEqual(codes({ username }), {}, username);
});

test("[002-AC30] page names cannot be usernames", () => {
  for (const username of ["login", "Explore", "api", "settings"])
    assert.deepEqual(codes({ username }), { username: "TAKEN" }, username);
});

test("[002-AC30] password rules", () => {
  assert.deepEqual(codes({ password: "a1b2c" }), { password: "TOO_SHORT" });
  assert.deepEqual(codes({ password: "a1b2c3" }), {});
  assert.deepEqual(codes({ password: "a".repeat(129) }), {
    password: "TOO_LONG",
  });
  for (const password of ["123456", "Password", "QWERTY123"])
    assert.deepEqual(codes({ password }), { password: "COMMON" }, password);
  assert.deepEqual(codes({ password: "ALI.valiev_1" }), {
    password: "SAME_AS_USERNAME",
  });
});

test("[002-AC31] the thirteenth birthday is the first allowed day", () => {
  assert.deepEqual(codes({ birthDate: "2013-12-24" }), {});
  assert.deepEqual(codes({ birthDate: "2013-12-25" }), {
    birthDate: "TOO_YOUNG",
  });
});

test("[002-AC10] password is kept as a salted Argon2id hash and can be checked", async () => {
  const [one, two] = await Promise.all([
    hashPassword("гули сурх"),
    hashPassword("гули сурх"),
  ]);
  assert.match(one, /^\$argon2id\$v=19\$m=19456,t=2,p=1\$[^$]+\$[^$]+$/);
  assert.notEqual(one, two);
  assert.equal(await verifyPassword("гули сурх", one), true);
  assert.equal(await verifyPassword("гули сурҳ", one), false);
});

test("[002-AC11] a missing or broken hash is a wrong password, not an error", async () => {
  for (const hash of [null, undefined, "", "HASH-SECRET", "$argon2id$v=19$x"])
    assert.equal(await verifyPassword("anything", hash), false);
});
