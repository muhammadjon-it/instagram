import test from "node:test";
import assert from "node:assert/strict";
import { checkForm } from "../../client/src/features/auth/signupSchema.ts";
import { checkSignup } from "../src/services/authRules.js";

const good = {
  email: "a@example.test",
  password: "gulu-bulbul",
  username: "good.name_1",
  birthDate: "2000-02-29",
  displayName: "",
};

test("[002-AC30] the form and the server name the same broken rule", () => {
  const changes = [
    {},
    { email: "" },
    { email: "no-at" },
    { email: `${"a".repeat(250)}@example.test` },
    { password: "" },
    { password: "12345" },
    { password: "x".repeat(129) },
    { password: "Good.Name_1" },
    { username: "" },
    { username: "a".repeat(31) },
    { username: ".a" },
    { username: "a." },
    { username: "a..b" },
    { username: "гул" },
    { birthDate: "" },
    { birthDate: "2001-02-29" },
    { birthDate: "1899-01-01" },
    { birthDate: `${new Date().getFullYear() - 3}-01-01` },
    { displayName: "x".repeat(65) },
    { displayName: "a\u0007b" },
  ];
  for (const change of changes) {
    const form = { ...good, ...change };
    const server = checkSignup(form).fieldErrors ?? {};
    const expected = Object.fromEntries(
      Object.entries(server).map(([field, { code }]) => [field, code]),
    );
    assert.deepEqual(checkForm(form), expected, JSON.stringify(change));
  }
});

test("[002-AC30] a misplaced dot has its own message", () => {
  for (const username of [".a", "a.", "a..b", "."])
    assert.equal(checkForm({ ...good, username }).username, "DOTS", username);
  for (const username of ["гул", "a b", ".a!"])
    assert.equal(checkForm({ ...good, username }).username, "INVALID");
});
