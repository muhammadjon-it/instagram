import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { request } from "node:http";
import { createWebServer } from "../../../client/server.mjs";
import { makeAccount, makeImage, startStack } from "../helpers/env.js";

let s;
let ali;
let image;
before(async () => {
  s = await startStack();
  ali = await makeAccount(s.db, "t_ali");
  image = await makeImage(60, 40);
});
after(() => s?.close());

const init = async (data) =>
  s.call(ali.id, "POST", "/api/uploads/init", {
    kind: "post-image",
    mimeType: "image/jpeg",
    byteSize: image.length,
    ...data,
  });
const send = (id, bytes) =>
  fetch(`${s.base}/api/uploads/${id}/content`, {
    method: "PUT",
    headers: { "x-test-user": ali.id },
    body: bytes,
  });

test("[004-AC30] media answers byte ranges", async () => {
  const { id } = await s.put(ali.id, "post-image", "image/jpeg", image);
  await s.call(ali.id, "POST", "/api/posts", { media: [{ id }] });
  await s.pipeline.idle();
  const get = (range) =>
    fetch(`${s.base}/api/media/${id}`, {
      headers: { "x-test-user": ali.id, ...(range ? { range } : {}) },
    });
  const full = await get();
  assert.equal(full.status, 200);
  assert.equal(full.headers.get("accept-ranges"), "bytes");
  const all = Buffer.from(await full.arrayBuffer());
  const size = all.length;
  for (const [range, from, to] of [
    ["bytes=0-9", 0, 9],
    ["bytes=5-", 5, size - 1],
    ["bytes=-7", size - 7, size - 1],
    [`bytes=3-${size + 100}`, 3, size - 1],
  ]) {
    const res = await get(range);
    assert.equal(res.status, 206, range);
    assert.equal(
      res.headers.get("content-range"),
      `bytes ${from}-${to}/${size}`,
    );
    assert.equal(res.headers.get("content-length"), String(to - from + 1));
    assert.deepEqual(
      Buffer.from(await res.arrayBuffer()),
      all.subarray(from, to + 1),
    );
  }
  for (const range of [`bytes=${size}-`, "bytes=-0"]) {
    const res = await get(range);
    assert.equal(res.status, 416, range);
    assert.equal(res.headers.get("content-range"), `bytes */${size}`);
    const error = await res.json();
    assert.equal(error.code, "RANGE_NOT_SATISFIABLE");
    assert.equal(error.messageKey, "errors.rangeNotSatisfiable");
    assert.ok(error.requestId);
  }
  for (const range of ["bytes=9-2", "bytes=0-1,4-5", "lines=1-2"]) {
    const res = await get(range);
    assert.equal(res.status, 200, range);
    await res.arrayBuffer();
  }
});

test("[004-AC9] a cut upload can be sent again, a received one is not taken twice", async () => {
  const { body } = await init();
  await new Promise((resolve) => {
    const req = request(`${s.base}/api/uploads/${body.id}/content`, {
      method: "PUT",
      headers: { "x-test-user": ali.id, "content-length": image.length },
    });
    req.on("error", resolve);
    req.write(image.subarray(0, 100), () =>
      setTimeout(() => req.destroy(), 50),
    );
    req.on("close", resolve);
  });
  assert.equal((await send(body.id, image)).status, 200);
  const again = await send(body.id, image);
  assert.equal(again.status, 409);
  assert.equal((await again.json()).code, "UPLOAD_ALREADY_RECEIVED");
});

test("[004-AC2] the server checks type and size itself", async () => {
  assert.equal(
    (await init({ mimeType: "image/gif" })).body.code,
    "MEDIA_TYPE_UNSUPPORTED",
  );
  assert.equal(
    (await init({ byteSize: 20_000_001 })).body.code,
    "MEDIA_SIZE_LIMIT",
  );
  const fake = Buffer.from("GIF89a not a picture");
  const { body } = await init({ byteSize: fake.length });
  const res = await send(body.id, fake);
  assert.deepEqual(
    [res.status, (await res.json()).code],
    [400, "MEDIA_INVALID"],
  );
  // Браузер на ҳар MOV-ро мехонад: давомнокиро сервер худаш чен мекунад.
  const video = { kind: "post-video", mimeType: "video/quicktime" };
  assert.equal((await init(video)).status, 201);
  assert.equal(
    (await init({ ...video, durationMs: 600_001 })).body.code,
    "MEDIA_DURATION_LIMIT",
  );
});

test("[004-AC9] a slow 500 MB upload is not cut after five minutes", () => {
  const web = createWebServer({ apiUrl: s.base, handlePage: () => {} });
  for (const server of [s.server, web]) {
    assert.equal(server.requestTimeout, 2 * 60 * 60 * 1000);
    assert.equal(server.headersTimeout, 60_000);
  }
});
