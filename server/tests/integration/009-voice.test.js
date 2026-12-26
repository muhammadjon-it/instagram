import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import ffmpeg from "@ffmpeg-installer/ffmpeg";
import { startChats } from "../helpers/chats.js";

const run = promisify(execFile);
let w;
let dir;
let ali;
let vali;
let id;
before(async () => {
  w = await startChats();
  dir = await mkdtemp(path.join(os.tmpdir(), "voice-"));
  [ali, vali] = await w.people("ali", "vali");
  id = await w.open(ali, vali);
});
after(async () => {
  await w?.s.close();
  if (dir) await rm(dir, { recursive: true, force: true });
});

// Мисли MediaRecorder: Opus дар WebM ё OGG.
async function record(name, seconds) {
  const file = path.join(dir, name);
  await run(ffmpeg.path, [
    ...["-y", "-v", "error", "-f", "lavfi"],
    ...["-i", `sine=frequency=440:duration=${seconds}`],
    ...["-c:a", "libopus", "-b:a", "32k", file],
  ]);
  return readFile(file);
}
async function upload(bytes, mimeType, durationMs) {
  const sent = await w.s.upload(
    ali,
    "message-voice",
    mimeType,
    bytes,
    durationMs,
  );
  await w.s.pipeline.idle();
  return sent;
}
const send = (mediaId) =>
  w.call(ali, "POST", "/messages", {
    conversationId: id,
    clientMessageId: `v${mediaId}`,
    mediaId,
  });

test("[009-AC20] [009-AC6] a voice message opens after Accept and plays as M4A in every browser", async () => {
  const webm = await upload(await record("a.webm", 2), "audio/webm", 2000);
  assert.ok(webm.status < 300, JSON.stringify(webm.body));
  await w.send(ali, id, "Салом");
  assert.equal((await w.chat(ali, id)).canVoice, false);
  const early = await send(webm.id);
  assert.deepEqual([early.status, early.body.code], [409, "VOICE_NOT_ALLOWED"]);
  await w.ok(vali, "POST", `/conversations/${id}/accept`);
  const ogg = await upload(await record("b.ogg", 1), "audio/ogg", 1000);
  for (const file of [webm, ogg]) {
    const { status, body } = await send(file.id);
    assert.equal(status, 201, JSON.stringify([body, w.s.logs]));
    assert.equal(body.content, "VOICE");
    assert.equal(body.media.mimeType, "audio/mp4");
    assert.ok(body.media.durationMs >= 900);
  }
  const heard = await fetch(`${w.s.base}/api/media/${webm.id}`, {
    headers: { "x-test-user": vali },
  });
  assert.equal(heard.headers.get("content-type"), "audio/mp4");
  await heard.arrayBuffer();
});

test("[009-AC20] the server refuses more than 60 seconds, whatever the browser says", async () => {
  const long = await record("long.webm", 62);
  assert.equal(
    (await upload(long, "audio/webm", 62_000)).body.code,
    "MEDIA_DURATION_LIMIT",
  );
  assert.equal(
    (await upload(long, "audio/webm", 60_000)).body.code,
    "MEDIA_DURATION_LIMIT",
  );
});
