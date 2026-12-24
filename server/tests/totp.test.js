import test from "node:test";
import assert from "node:assert/strict";
import { loadConfig } from "../src/config.js";
import { createSecretBox } from "../src/services/secretBox.js";
import { matchTotp, toBase32, totp, totpUri } from "../src/services/totp.js";
import { phoneCode } from "./helpers/browser.js";

const secret = Buffer.from("12345678901234567890");

test("[005-AC11] codes match the RFC 6238 examples", () => {
  for (const [seconds, code] of [
    [59, "94287082"],
    [1111111109, "07081804"],
    [1111111111, "14050471"],
    [1234567890, "89005924"],
    [2000000000, "69279037"],
    [20000000000, "65353130"],
  ])
    assert.equal(totp(secret, Math.floor(seconds / 30), 8), code);
  assert.equal(toBase32(secret), "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
});

test("[005-AC19] one step before and after is accepted, two are not", () => {
  const date = new Date(1_800_000_000_000);
  const step = 60_000_000;
  for (const [shift, expected] of [
    [-2, null],
    [-1, step - 1],
    [0, step],
    [1, step + 1],
    [2, null],
  ])
    assert.equal(matchTotp(secret, totp(secret, step + shift), date), expected);
  for (const bad of ["", "12345", "12345a", null, 123456])
    assert.equal(matchTotp(secret, bad, date), null);
  assert.equal(phoneCode(toBase32(secret), date), totp(secret, step));
});

test("[005-AC11] the link of the longest name fits into the QR code", () => {
  const uri = totpUri(Buffer.alloc(16), "a".repeat(30));
  assert.ok(Buffer.byteLength(uri) <= 106, String(uri.length));
});

test("[005-AC11] secret opens only with the same key and account", () => {
  const box = createSecretBox(Buffer.alloc(32, 1));
  const text = box.seal(secret, "ali");
  assert.deepEqual(box.open(text, "ali"), secret);
  assert.equal(box.open(text, "vali"), null);
  assert.equal(createSecretBox(Buffer.alloc(32, 2)).open(text, "ali"), null);
  assert.equal(createSecretBox(null), null);
  assert.notEqual(box.seal(secret, "ali"), text);
});

test("[005-AC11] a broken TOTP_KEY stops the server, a missing one does not", () => {
  assert.equal(loadConfig({}).totpKey, null);
  assert.equal(
    loadConfig({ TOTP_KEY: Buffer.alloc(32).toString("base64") }).totpKey
      .length,
    32,
  );
  assert.throws(() => loadConfig({ TOTP_KEY: "short" }), /TOTP_KEY/);
});
