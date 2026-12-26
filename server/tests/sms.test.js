import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import os from "node:os";
import path from "node:path";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { createSms, SmsRejected } from "../src/sms/sms.js";
import { codeText } from "../src/sms/texts.js";

const keys = { login: "992900000000", key: "secret-hash", sender: "ZUDSMS" };
const message = { to: "+992901234567", text: "1234" };
const answering = (status, body) => async () =>
  new Response(JSON.stringify(body), { status });

test("[042-AC8] the request is signed and the key itself is not sent", async () => {
  let sent;
  const request = async (url, options) => {
    sent = { url, body: JSON.parse(options.body), raw: options.body };
    return new Response("{}", { status: 201 });
  };
  await createSms({ sms: keys, request }).send(message);
  assert.equal(sent.url, "https://api.zudsms.tj/api/v1/send");
  const { txn_id: id, str_hash: hash, ...rest } = sent.body;
  assert.match(
    id,
    /^[1-9]\d{15}$/,
    "the service takes only a positive integer",
  );
  assert.deepEqual(rest, {
    from: "ZUDSMS",
    phone_number: "992901234567",
    msg: "1234",
    login: "992900000000",
  });
  assert.equal(
    hash,
    crypto
      .createHash("sha256")
      .update(`${id};992900000000;ZUDSMS;992901234567;secret-hash`)
      .digest("hex"),
  );
  assert.ok(!sent.raw.includes("secret-hash"));
});

test("[042-AC7] a refusal of the service is told apart from silence", async () => {
  for (const [status, body, code] of [
    [402, { code: 119 }, "119"],
    [422, { error: { code: 106 } }, "106"],
    [200, { status: "error", code: 107 }, "107"],
    [502, null, "502"],
  ])
    await assert.rejects(
      createSms({ sms: keys, request: answering(status, body) }).send(message),
      (error) => error instanceof SmsRejected && error.code === code,
    );
  const silent = (url, { signal }) =>
    new Promise((resolve, reject) => {
      const alive = setTimeout(resolve, 5000);
      signal.addEventListener("abort", () => {
        clearTimeout(alive);
        reject(signal.reason);
      });
    });
  await assert.rejects(
    createSms({ sms: keys, request: silent, timeout: 50 }).send(message),
    (error) => !(error instanceof SmsRejected),
  );
});

test("[042-AC12] the reason of a refusal is kept for the log without the number", async () => {
  const body = { code: 112, msg: "Refused", reason: "992901234567 blocked" };
  await assert.rejects(
    createSms({ sms: keys, request: answering(502, body) }).send(message),
    { code: "112", reason: "Refused / *** blocked" },
  );
});

test("[042-AC8] without keys nothing goes out: a file here, an error in production", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "sms-"));
  const request = () => assert.fail("no request without keys");
  await createSms({ outbox: dir, request }).send(message);
  const [file] = await readdir(dir);
  assert.deepEqual(JSON.parse(await readFile(path.join(dir, file))), message);
  await rm(dir, { recursive: true });
  await assert.rejects(
    createSms({ nodeEnv: "production", request }).send(message),
    SmsRejected,
  );
});

test("[042-AC2] the text fits one SMS in every language", () => {
  for (const language of ["tg", "ru", "en"]) {
    const text = codeText(language, "0427");
    assert.ok(text.includes("0427") && text.length <= 70, text);
  }
});
